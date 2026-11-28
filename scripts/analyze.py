"""Build panic indicators, CB/CBAS indices and the event study.
Writes JSON for the static dashboard into docs/data/.

Rules followed to avoid look-ahead bias:
  * every threshold that is a percentile uses an EXPANDING window (only past data)
  * a signal observed at day t's close is entered at day t+1's close
  * signals are de-clustered: a new event needs >= COOLDOWN trading days of quiet
"""
import os
import json
import math
import numpy as np
import pandas as pd
from common import ROOT, OUT

HORIZONS = [20, 60, 120, 250]          # ~1, 3, 6, 12 months
COOLDOWN = 60
RF_DISCOUNT = 0.02                      # discount rate for CB bond floor (CBAS)
RNG = np.random.default_rng(42)
os.makedirs(OUT, exist_ok=True)


# ---------------------------------------------------------------- TAIEX
def load_taiex():
    df = pd.read_csv(os.path.join(ROOT, "data", "taiex.csv"), parse_dates=["date"])
    df = df.set_index("date").sort_index()
    df = df[df.close > 0]
    c = df.close
    df["ret1"] = c.pct_change()
    df["ret5"] = c.pct_change(5)
    df["ret20"] = c.pct_change(20)
    df["dd252"] = c / c.rolling(252, min_periods=60).max() - 1
    df["dd_ath"] = c / c.cummax() - 1
    df["vol20"] = df.ret1.rolling(20).std() * math.sqrt(252)
    df["bias200"] = c / c.rolling(200, min_periods=120).mean() - 1
    if "turnover" in df:
        df["turn_ratio"] = df.turnover / df.turnover.rolling(60).mean()
    # composite panic score: average expanding percentile of 4 stress gauges
    parts = pd.DataFrame({
        "dd": -df.dd252, "vol": df.vol20, "bias": -df.bias200, "mom": -df.ret20})
    ranks = parts.expanding(min_periods=500).rank(pct=True)
    df["score"] = ranks.mean(axis=1, skipna=False) * 100
    return df


def exp_pct(s, q, min_periods=500):
    return s.expanding(min_periods=min_periods).quantile(q)


# ---------------------------------------------------------------- CB
def load_cb():
    p = os.path.join(ROOT, "data", "cb_quotes.csv.gz")
    if not os.path.exists(p):
        return None, None
    q = pd.read_csv(p, dtype={"code": str}, parse_dates=["date"])
    q = q[q.ref > 0]
    w = q.pivot_table(index="date", columns="code", values="ref")
    ret = w.pct_change(fill_method=None)
    ret = ret.where(ret.abs() < 0.25)       # drop listing/conv/data glitches
    prev = w.shift(1)
    daily = pd.DataFrame(index=w.index)
    daily["n_listed"] = w.notna().sum(axis=1)
    daily["median_px"] = w.median(axis=1)
    daily["pct_below100"] = (w < 100).sum(axis=1) / daily.n_listed * 100
    daily["pct_below95"] = (w < 95).sum(axis=1) / daily.n_listed * 100
    # equal-weight index of all CBs
    daily["ew_ret"] = ret.mean(axis=1)
    # "bond-like" bucket: CBs priced <= 105 yesterday (the defensive panic buy)
    low = ret.where(prev <= 105)
    daily["low_ret"] = low.mean(axis=1)
    daily["n_low"] = low.notna().sum(axis=1)
    for k in ["ew", "low"]:
        daily[f"{k}_idx"] = (1 + daily[f"{k}_ret"].fillna(0)).cumprod() * 100
    traded = q.dropna(subset=["close"]).groupby("date").amount.sum()
    daily["amount"] = traded.reindex(daily.index) / 1e8   # 億元
    return daily, q


def load_board(quotes):
    p = os.path.join(ROOT, "data", "cb_board.csv.gz")
    if not os.path.exists(p):
        return None, None
    b = pd.read_csv(p, dtype={"code": str}, parse_dates=["date"])
    b = b[(b.cb_ref > 0) & (b.conv_price > 0)]
    # files mix "YYYY/MM/DD" and "YYYYMMDD"; normalize before parsing
    def pdate(s):
        s = s.astype("string").str.replace("/", "", regex=False).str.strip()
        return pd.to_datetime(s, format="%Y%m%d", errors="coerce")
    put_d = pdate(b.put_date)
    end_d = pdate(b.conv_end)
    has_put = (put_d > b.date) & (b.put_price > 0)
    target = put_d.where(has_put, end_d)
    redeem = b.put_price.where(has_put, 100.0)
    T = ((target - b.date).dt.days / 365.25).clip(lower=0)
    b["years"] = T
    b["bond_floor"] = redeem / (1 + RF_DISCOUNT) ** T
    b["parity"] = 100 * b.stock_px / b.conv_price
    b["conv_prem"] = (b.cb_ref / b.parity - 1) * 100
    b["cbas_prem"] = b.cb_ref - b.bond_floor          # CBAS option value per 100
    b["cbas_lev"] = b.parity / b.cbas_prem.where(b.cbas_prem > 1)
    agg = b.groupby("date").agg(
        cbas_med=("cbas_prem", "median"), conv_prem_med=("conv_prem", "median"),
        parity_med=("parity", "median"))
    # share of CBs whose option is near worthless (deep out of the money)
    agg["pct_cbas_lt5"] = b.assign(x=b.cbas_prem < 5).groupby("date").x.mean() * 100
    last = b[b.date == b.date.max()].copy()
    names = quotes.sort_values("date").groupby("code").name.last()
    last["name"] = last.code.map(names)
    return agg, last


# ---------------------------------------------------------------- event study
def declutter(sig, cooldown=COOLDOWN):
    sig = sig.fillna(False).astype(bool)
    idx = np.flatnonzero(sig.values)
    # a new event starts only after `cooldown` days with no trigger at all,
    # so one long panic counts as one event (its first day)
    keep, last = [], -10**9
    for i in idx:
        if i - last > cooldown:
            keep.append(i)
        last = i
    return keep


def fwd_returns(price, h):
    """return from close[t+1] to close[t+1+h]"""
    p = price.values
    out = np.full(len(p), np.nan)
    out[: len(p) - 1 - h] = p[1 + h:] / p[1: len(p) - h] - 1
    return out


def fwd_min(price, h):
    """worst drawdown from entry within the next h days"""
    p = price.values
    out = np.full(len(p), np.nan)
    for i in range(len(p) - 1 - h):
        e = p[i + 1]
        out[i] = p[i + 1: i + 2 + h].min() / e - 1
    return out


def study(sig, price, label_dates, name, asset):
    res = {"name": name, "asset": asset, "horizons": {}}
    ev = declutter(sig)
    fr = {h: fwd_returns(price, h) for h in HORIZONS}
    fm = fwd_min(price, 120)
    valid_all = {h: fr[h][~np.isnan(fr[h])] for h in HORIZONS}
    for h in HORIZONS:
        vals = np.array([fr[h][i] for i in ev if not np.isnan(fr[h][i])])
        base = valid_all[h]
        if len(vals) == 0 or len(base) == 0:
            continue
        # bootstrap: chance a random set of n days does at least this well
        n = len(vals)
        boot = RNG.choice(base, size=(4000, n)).mean(axis=1)
        p = float((boot >= vals.mean()).mean())
        res["horizons"][h] = {
            "n": n, "mean": vals.mean() * 100, "median": float(np.median(vals)) * 100,
            "base": base.mean() * 100, "excess": (vals.mean() - base.mean()) * 100,
            "win": float((vals > 0).mean()) * 100,
            "base_win": float((base > 0).mean()) * 100, "p": p}
    res["events"] = [{
        "date": label_dates[i].strftime("%Y-%m-%d"),
        "px": round(float(price.iloc[i]), 2),
        **{f"r{h}": (None if np.isnan(fr[h][i]) else round(fr[h][i] * 100, 1))
           for h in HORIZONS},
        "mae120": None if np.isnan(fm[i]) else round(fm[i] * 100, 1)} for i in ev]
    return res


def clean(o):
    if isinstance(o, dict):
        return {str(k): clean(v) for k, v in o.items()}
    if isinstance(o, list):
        return [clean(v) for v in o]
    if isinstance(o, (float, np.floating)):
        return None if (math.isnan(o) or math.isinf(o)) else round(float(o), 3)
    if isinstance(o, (np.integer,)):
        return int(o)
    return o


def series_json(df, cols, digits=2):
    out = {"date": [d.strftime("%Y-%m-%d") for d in df.index]}
    for c in cols:
        out[c] = [None if pd.isna(v) else round(float(v), digits) for v in df[c]]
    return out


def main():
    tx = load_taiex()
    cb, quotes = load_cb()
    board_agg, board_last = (None, None)
    if quotes is not None:
        board_agg, board_last = load_board(quotes)

    # ---- panic definitions on TAIEX (all causal)
    defs = {
        "DD20": ("距一年高點跌幅 ≥ 20%（技術性熊市）", tx.dd252 <= -0.20),
        "DD30": ("距一年高點跌幅 ≥ 30%", tx.dd252 <= -0.30),
        "BIAS200": ("年線乖離 ≤ -15%", tx.bias200 <= -0.15),
        "CRASH5": ("5 日跌幅 ≥ 10%", tx.ret5 <= -0.10),
        "VOL95": ("20 日波動率 ≥ 歷史 95 百分位", tx.vol20 >= exp_pct(tx.vol20, 0.95)),
        "SCORE90": ("綜合恐慌分數 ≥ 90", tx.score >= 90),
        "SCORE97": ("綜合恐慌分數 ≥ 97（極度恐慌）", tx.score >= 97),
    }
    if cb is not None:
        b100 = cb.pct_below100.reindex(tx.index)
        defs["CB_BREADTH"] = ("CB 跌破面額比例 ≥ 歷史 90 百分位",
                              b100 >= exp_pct(b100.dropna(), 0.90, 250).reindex(tx.index))
        defs["CB_MED98"] = ("CB 中位價 < 98", cb.median_px.reindex(tx.index) < 98)

    studies = []
    for key, (label, sig) in defs.items():
        r = study(sig, tx.close, tx.index, key, "TAIEX")
        r["label"] = label
        studies.append(r)
        if cb is not None:
            sub = tx.index[tx.index >= cb.index.min()]
            s2 = sig.reindex(sub)
            for asset, col in [("CB_EW", "ew_idx"), ("CB_LOW", "low_idx"), ("TAIEX_2007", None)]:
                px = tx.close.reindex(sub) if col is None else cb[col].reindex(sub).ffill()
                r2 = study(s2, px, sub, key, asset)
                r2["label"] = label
                studies.append(r2)

    # ---- current status
    last = tx.iloc[-1]
    status = {
        "date": tx.index[-1].strftime("%Y-%m-%d"), "close": last.close,
        "start": tx.index[0].strftime("%Y-%m-%d"),
        "cb_start": None if cb is None else cb.index[0].strftime("%Y-%m-%d"),
        "cb_days": None if cb is None else int(len(cb)),
        "dd252": last.dd252 * 100, "bias200": last.bias200 * 100,
        "vol20": last.vol20 * 100, "ret5": last.ret5 * 100, "score": last.score,
        "vol95": exp_pct(tx.vol20, 0.95).iloc[-1] * 100,
        "signals": {k: bool(v[1].fillna(False).iloc[-1]) for k, v in defs.items()},
    }
    if cb is not None:
        cl = cb.iloc[-1]
        status.update({"cb_date": cb.index[-1].strftime("%Y-%m-%d"),
                       "cb_median": cl.median_px, "cb_below100": cl.pct_below100,
                       "cb_n": cl.n_listed,
                       "cb_below100_p90": exp_pct(cb.pct_below100, 0.90, 250).iloc[-1]})
    if board_agg is not None:
        bl = board_agg.iloc[-1]
        status.update({"cbas_med": bl.cbas_med, "conv_prem_med": bl.conv_prem_med})

    tx_out = tx[tx.index >= "1990-01-01"]
    json.dump(clean({
        "status": status,
        "taiex": series_json(tx_out, ["close", "dd252", "vol20", "bias200", "score"], 4),
        "studies": studies,
        "defs": {k: v[0] for k, v in defs.items()},
        "horizons": HORIZONS, "cooldown": COOLDOWN,
    }), open(os.path.join(OUT, "panic.json"), "w"), ensure_ascii=False)

    if cb is not None:
        cbj = series_json(cb, ["median_px", "pct_below100", "pct_below95", "ew_idx",
                               "low_idx", "n_listed", "amount"])
        if board_agg is not None:
            ba = board_agg.reindex(cb.index)
            for c in ["cbas_med", "conv_prem_med", "pct_cbas_lt5"]:
                cbj[c] = [None if pd.isna(v) else round(float(v), 2) for v in ba[c]]
        json.dump(clean(cbj), open(os.path.join(OUT, "cb.json"), "w"), ensure_ascii=False)
    if board_last is not None:
        cols = ["code", "name", "cb_ref", "stock_px", "conv_price", "parity",
                "conv_prem", "bond_floor", "cbas_prem", "cbas_lev", "years",
                "put_date", "put_price", "outstanding"]
        t = board_last[cols].sort_values("code")
        json.dump(clean({"date": board_last.date.max().strftime("%Y-%m-%d"),
                         "rows": t.astype(object).where(t.notna(), None).values.tolist(),
                         "cols": cols}),
                  open(os.path.join(OUT, "cb_today.json"), "w"), ensure_ascii=False)

    # ---- market temperature: 0 = 冰點 (extreme panic) ... 100 = 過熱
    # each gauge is an expanding (past-only) percentile, so 10° means colder
    # than 90% of all earlier days of that gauge
    temp = pd.DataFrame(index=tx.index)
    temp["index"] = 100 - tx.score
    if cb is not None:
        b = cb.pct_below100.expanding(250).rank(pct=True) * 100
        temp["cb"] = 100 - b.reindex(tx.index, method="ffill", limit=3)
    if board_agg is not None:
        c = board_agg.cbas_med.expanding(120).rank(pct=True) * 100
        temp["cbas"] = c.reindex(tx.index, method="ffill", limit=3)
    temp["all"] = temp.mean(axis=1, skipna=True)
    temp = temp[temp["all"].notna() & (temp.index >= "1992-01-01")]
    lt = temp.iloc[-1]
    tj = series_json(temp, list(temp.columns), 1)
    tj["latest"] = {k: (None if pd.isna(lt[k]) else round(float(lt[k]), 1))
                    for k in temp.columns}
    tj["date_latest"] = temp.index[-1].strftime("%Y-%m-%d")
    json.dump(clean(tj), open(os.path.join(OUT, "temp.json"), "w"), ensure_ascii=False)
    print("ok", status)


if __name__ == "__main__":
    main()

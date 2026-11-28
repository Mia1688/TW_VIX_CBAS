"""TAIEX daily close + turnover since 1990-01-04 from TWSE (FMTQIK),
OHLC from MI_5MINS_HIST (1999+). Cached per month under data/raw/twse/.
Past months are fetched once; the current and previous month are refreshed.
Optional pre-1990 history can be merged from data/manual/taiex_pre1990.csv
(columns: date,close)."""
import os
import json
import datetime as dt
import pandas as pd
from common import RAW, ROOT, get, roc_to_iso

FMT = "https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK?date={}&response=json"
WITH_OHLC = False  # not needed for the study; doubles TWSE requests
OHLC = "https://www.twse.com.tw/rwd/zh/TAIEX/MI_5MINS_HIST?date={}&response=json"


def num(s):
    s = str(s).replace(",", "").strip()
    try:
        return float(s)
    except ValueError:
        return None


def fetch_month(kind, url, y, m, refresh):
    d = os.path.join(RAW, "twse", kind)
    os.makedirs(d, exist_ok=True)
    fn = os.path.join(d, f"{y}{m:02d}.json")
    if os.path.exists(fn) and not refresh:
        return json.load(open(fn, encoding="utf-8"))
    js = get(url.format(f"{y}{m:02d}01"), sleep=5.0, tries=10, expect_json=True)
    if js.get("stat") != "OK":
        js = {"stat": js.get("stat"), "data": []}
    json.dump(js, open(fn, "w", encoding="utf-8"), ensure_ascii=False)
    return js


YAHOO = ("https://query1.finance.yahoo.com/v8/finance/chart/%5ETWII"
         "?period1=0&period2=9999999999&interval=1d")


def yahoo():
    """Backup source for dates TWSE has not served yet (same index, matches
    TWSE to <0.05% on 1997-2001 overlap)."""
    js = get(YAHOO, sleep=0.2, expect_json=True)["chart"]["result"][0]
    q = js["indicators"]["quote"][0]
    df = pd.DataFrame({"date": pd.to_datetime(js["timestamp"], unit="s")
                       .tz_localize("UTC").tz_convert("Asia/Taipei").strftime("%Y-%m-%d"),
                       "close": q["close"], "volume": q["volume"]})
    return df.dropna(subset=["close"]).drop_duplicates("date", keep="last").set_index("date")


def run(twse=True):
    today = dt.date.today()
    recent = {(today.year, today.month)}
    pm = today.replace(day=1) - dt.timedelta(days=1)
    recent.add((pm.year, pm.month))
    rows, orows = [], []
    for y in range(1990, today.year + 1):
        for m in range(1, 13):
            if (y, m) > (today.year, today.month):
                break
            fn = os.path.join(RAW, "twse", "fmtqik", f"{y}{m:02d}.json")
            if not twse and not os.path.exists(fn):
                continue
            js = fetch_month("fmtqik", FMT, y, m, twse and (y, m) in recent)
            for r in js.get("data", []):
                rows.append({"date": roc_to_iso(r[0]), "volume": num(r[1]),
                             "turnover": num(r[2]), "close": num(r[4])})
            if WITH_OHLC and y >= 1999:
                js = fetch_month("ohlc", OHLC, y, m, (y, m) in recent)
                for r in js.get("data", []):
                    orows.append({"date": roc_to_iso(r[0]), "open": num(r[1]),
                                  "high": num(r[2]), "low": num(r[3])})
            print(y, m, len(rows), flush=True)
    df = pd.DataFrame(rows).drop_duplicates("date").set_index("date")
    if orows:
        df = df.join(pd.DataFrame(orows).drop_duplicates("date").set_index("date"))
    df["source"] = "TWSE"
    try:
        yh = yahoo()
        yh = yh[yh.index > df.index.max()]
        yh["source"] = "Yahoo"
        df = pd.concat([df, yh])
    except Exception as e:  # Yahoo is only a fallback
        print("yahoo failed:", e)
    pre = os.path.join(ROOT, "data", "manual", "taiex_pre1990.csv")
    if os.path.exists(pre):
        p = pd.read_csv(pre).set_index("date")
        p = p[p.index < df.index.min()]
        df = pd.concat([p, df])
    df.sort_index().to_csv(os.path.join(ROOT, "data", "taiex.csv"))
    print("saved", len(df), df.index.min(), df.index.max())


if __name__ == "__main__":
    import sys
    run(twse="--cache-only" not in sys.argv)

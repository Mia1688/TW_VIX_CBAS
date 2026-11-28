"""Parse cached TPEx Big5 CSVs into tidy tables.

data/cb_quotes.csv.gz : date, code, name, close (traded only), ref (daily mark =
                        next-day reference price), units, amount
data/cb_board.csv.gz  : date, code, conv_price, put_date, put_price, maturity,
                        issue_amt, outstanding, cb_ref, stock_px, coupon
"""
import os
import csv
import io
import pandas as pd
from common import RAW, ROOT


def num(s):
    s = (s or "").replace(",", "").strip()
    try:
        return float(s)
    except ValueError:
        return None


def rows(path):
    raw = open(path, "rb").read()
    try:
        text = raw.decode("big5hkscs")
    except UnicodeDecodeError:
        text = raw.decode("cp950", errors="replace")
    header = None
    for r in csv.reader(io.StringIO(text)):
        if not r:
            continue
        if r[0] == "HEADER":
            header = [h.strip() for h in r[1:]]
        elif r[0] == "BODY" and header:
            yield dict(zip(header, [c.strip() for c in r[1:]]))


def merge_save(df, name):
    """Merge freshly parsed days into the committed table: days present in the
    raw cache replace the stored ones, older days are kept as they are. This
    lets the daily job run with only the last few weeks of raw files."""
    path = os.path.join(ROOT, "data", name)
    if os.path.exists(path) and len(df):
        old = pd.read_csv(path, dtype={"code": str})
        old = old[~old.date.isin(set(df.date))]
        df = pd.concat([old, df], ignore_index=True)
    elif os.path.exists(path):
        df = pd.read_csv(path, dtype={"code": str})
    df = df.sort_values(["date", "code"], kind="stable").reset_index(drop=True)
    df.to_csv(path, index=False)
    return df


def raw_files(d):
    return sorted(os.listdir(d)) if os.path.isdir(d) else []


def parse_quotes():
    d = os.path.join(RAW, "cb", "rsta0113")
    out = []
    for fn in raw_files(d):
        date = f"{fn[:4]}-{fn[4:6]}-{fn[6:8]}"
        for r in rows(os.path.join(d, fn)):
            if r.get("交易") != "等價" or not r.get("代號"):
                continue
            out.append((date, r["代號"], r["名稱"], num(r.get("收市")),
                        num(r.get("明日參價")) or num(r.get("均價")),
                        num(r.get("單位")), num(r.get("金額"))))
    df = pd.DataFrame(out, columns=["date", "code", "name", "close", "ref",
                                    "units", "amount"])
    df = merge_save(df, "cb_quotes.csv.gz")
    print("quotes", len(df), df.date.min(), df.date.max(), df.code.nunique(), "bonds")
    return df


def parse_board():
    d = os.path.join(RAW, "cb", "cbdrs001")
    out = []
    for fn in raw_files(d):
        date = f"{fn[:4]}-{fn[4:6]}-{fn[6:8]}"
        for r in rows(os.path.join(d, fn)):
            out.append((date, r.get("債券代碼"), num(r.get("轉換價格")),
                        r.get("最近賣回權迄日") or None, num(r.get("最近賣回權價格")),
                        r.get("轉換迄日") or None, num(r.get("原始發行總額")),
                        num(r.get("上月底發行餘額")), num(r.get("轉債參考價格")),
                        num(r.get("轉換標的股票價格")), num(r.get("票面利率"))))
    df = pd.DataFrame(out, columns=["date", "code", "conv_price", "put_date",
                                    "put_price", "conv_end", "issue_amt",
                                    "outstanding", "cb_ref", "stock_px", "coupon"])
    df = merge_save(df, "cb_board.csv.gz")
    print("board", len(df), df.date.min(), df.date.max())
    return df


if __name__ == "__main__":
    parse_quotes()
    parse_board()

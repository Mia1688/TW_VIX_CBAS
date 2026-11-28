"""Download every daily TPEx convertible-bond file (incremental).

rsta0113 : daily quotes of every CB traded (from 2007-01)
cbdrs001 : CB info board - conversion price, put, underlying price (from ~2017)

Raw CSVs (Big5) are cached under data/raw/cb/<code>/YYYYMMDD.csv, so
re-running only downloads days that are missing.
"""
import os
import sys
import datetime as dt
from common import RAW, get, roc_to_iso

API = "https://www.tpex.org.tw/www/zh-tw/bond/cbDaily"
BASE = "https://www.tpex.org.tw"
CODES = {"rsta0113": "2007-01", "cbdrs001": "2017-01"}


def months(start, end):
    y, m = map(int, start.split("-"))
    while (y, m) <= (end.year, end.month):
        yield y, m
        m += 1
        if m == 13:
            y, m = y + 1, 1


def run(since=None, only=None, until=None):
    today = dt.date.today()
    if until:
        today = dt.date(int(until[:4]), int(until[5:7]), 1)
    for code, start in CODES.items():
        if only and code != only:
            continue
        d = os.path.join(RAW, "cb", code)
        os.makedirs(d, exist_ok=True)
        have = set(os.listdir(d))
        st = since or start
        if since and since < start:
            st = start
        for y, m in months(st, today):
            # skip whole past months already complete (list call is cheap but polite)
            js = get(API, "POST", {"date": f"{y}/{m:02d}/01", "fileCode": code,
                                   "response": "json"}, sleep=0.3, expect_json=True)
            rows = js["tables"][0]["data"]
            n_new = 0
            for row in rows:
                iso = roc_to_iso(row[0]).replace("-", "")
                fn = f"{iso}.csv"
                if fn in have:
                    continue
                body = get(BASE + row[1], sleep=0.25)
                with open(os.path.join(d, fn), "wb") as f:
                    f.write(body)
                n_new += 1
            print(f"{code} {y}-{m:02d}: {len(rows)} days, {n_new} new", flush=True)


if __name__ == "__main__":
    # optional arg: YYYY-MM to only scan from that month (daily mode)
    # usage: fetch_cb.py [since YYYY-MM] [code] [until YYYY-MM]
    a = sys.argv[1:] + [None] * 3
    run(a[0], a[1], a[2])

"""Shared helpers: polite HTTP session with retry/backoff and paths."""
import os
import time
import random
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "docs", "data")

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")

_session = requests.Session()
_session.headers.update({"User-Agent": UA})


def get(url, method="GET", data=None, sleep=0.6, tries=5, expect_json=False):
    """HTTP with throttling. TWSE returns an HTML 'security' page when it
    rate-limits; treat that as a retryable failure with long backoff."""
    last = None
    for i in range(tries):
        time.sleep(sleep + random.random() * sleep)
        try:
            r = _session.request(method, url, data=data, timeout=30)
            body = r.content
            blocked = b"FOR SECURITY REASONS" in body[:2000]
            if r.status_code == 200 and not blocked:
                if expect_json:
                    return r.json()
                return body
            last = f"HTTP {r.status_code}{' (rate-limited)' if blocked else ''}"
        except Exception as e:  # network / json errors
            last = repr(e)
        limited = "rate-limited" in str(last) or "HTTP 307" in str(last) or "HTTP 403" in str(last)
        wait = (60 if limited else 5) * (i + 1)
        print(f"  retry {i+1}/{tries} {url} -> {last}; sleeping {wait}s", flush=True)
        time.sleep(wait)
    raise RuntimeError(f"failed {url}: {last}")


def roc_to_iso(s):
    """'97/10/31' or '115/11/23' -> '2008-10-31'."""
    s = s.strip()
    y, m, d = s.split("/")
    return f"{int(y)+1911:04d}-{int(m):02d}-{int(d):02d}"

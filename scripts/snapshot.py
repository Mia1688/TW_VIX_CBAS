"""Build docs/snapshot.html: the dashboard with today's JSON inlined
(a single self-contained file to share without hosting)."""
import os
from common import ROOT

docs = os.path.join(ROOT, "docs")
html = open(os.path.join(docs, "index.html"), encoding="utf-8").read()
parts = []
for key, fn in [("panic", "panic.json"), ("cb", "cb.json"), ("today", "cb_today.json")]:
    p = os.path.join(docs, "data", fn)
    parts.append(f'"{key}":' + (open(p, encoding="utf-8").read() if os.path.exists(p) else "null"))
inject = "<script>window.__DATA__={" + ",".join(parts) + "};</script>\n<script>\nconst $ ="
html = html.replace("<script>\nconst $ =", inject, 1)
out = os.path.join(docs, "snapshot.html")
open(out, "w", encoding="utf-8").write(html)
print(out, os.path.getsize(out) // 1024, "KB")

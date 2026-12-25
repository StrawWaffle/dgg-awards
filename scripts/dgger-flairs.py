"""
Flairs for the DGGer cards (src/archive/dgger-flairs.json): what each nominee
wore on their latest message this year. Sub tiers are left out (the card has a
tier stamp), and so are flairs destiny.gg hides. Read-only, over the chat
archive's Parquet.

Put the nominees' names in the placeholder, then pipe it to DuckDB's Python on
the archive's machine (see the workspace's wiki/data-sources.md).
"""
import json
import urllib.request

import duckdb

NAMES = __NAMES__
req = urllib.request.Request("https://r2cdn.destiny.gg/flairs/flairs.json", headers={"User-Agent": "Mozilla/5.0"})
shown = {
    f["name"]: {"label": f["label"], "image": f["image"][0]["url"]}
    for f in json.load(urllib.request.urlopen(req, timeout=20))
    if not f.get("hidden") and f.get("image") and "Subscriber" not in f["label"] and f["label"] != "New User"
}
db = duckdb.connect()
db.execute("SET TimeZone='UTC'; SET memory_limit='6GB'; SET threads=4")
src = "read_parquet('/media/Feijian/dgg-archive/messages/2026-*.parquet')"
rows = db.execute(
    f"SELECT lower(nick), arg_max(flairs, ts), max(ts)::DATE::VARCHAR FROM {src} WHERE flairs IS NOT NULL AND lower(nick) IN (SELECT unnest(?)) GROUP BY 1 ORDER BY 1",
    [[n.lower() for n in NAMES]],
).fetchall()
people = {n: [f for f in shown if f in json.loads(worn)] for n, worn, _ in rows}
used = {f for worn in people.values() for f in worn}
print(json.dumps({"until": max(day for *_, day in rows), "flairs": {k: v for k, v in shown.items() if k in used}, "people": {n: f for n, f in people.items() if f}}))

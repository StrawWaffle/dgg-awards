"""
Counts for the DGGer cards (src/archive/dgger-2026.json): each nominee's three
most used emotes this year. Read-only, over the chat archive's Parquet.

Put the nominees' names and destiny.gg's emote names in the two placeholders,
then pipe it to DuckDB's Python on the archive's machine (see the workspace's
wiki/data-sources.md).
"""
import collections
import json

import duckdb

NAMES, EMOTES = __NAMES__, set(__EMOTES__)
db = duckdb.connect()
db.execute("SET TimeZone='UTC'; SET memory_limit='6GB'; SET threads=4")
src = "read_parquet('/media/Feijian/dgg-archive/messages/2026-*.parquet')"
uses = collections.defaultdict(collections.Counter)
rows = db.execute(f"SELECT lower(nick), text FROM {src} WHERE lower(nick) IN (SELECT unnest(?))", [[n.lower() for n in NAMES]])
for nick, text in rows.fetchall():
    uses[nick].update(w for w in text.split() if w in EMOTES)
until = db.execute(f"SELECT max(ts)::DATE::VARCHAR FROM {src}").fetchone()[0]
print(json.dumps({"until": until, "people": {n: {"emotes": uses[n].most_common(3)} for n in sorted(uses)}}))

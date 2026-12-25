"""
Counts for the DGGer cards (src/archive/dgger-2026.json): each nominee's three
most used emotes this year, and the most people who sent one same emote with
their name in it inside 90 seconds. Read-only, over the chat archive's Parquet.

Put the nominees' names and destiny.gg's emote names in the two placeholders,
then pipe it to DuckDB's Python on the archive's machine (see the workspace's
wiki/data-sources.md). Names match by their usual capitals in chat, so "Pizza"
isn't "pizza". The day in the JSON is Miami's.
"""
import duckdb, json, re, sys, bisect, collections, datetime as dt
NAMES, EMOTES = __NAMES__, set(__EMOTES__)
c=duckdb.connect(); c.execute("SET TimeZone='UTC'; SET memory_limit='6GB'; SET threads=4")
src="read_parquet('/media/Feijian/dgg-archive/messages/2026-*.parquet')"
low={n.lower():n for n in NAMES}
BOTS={'bot','logs','_anon$','@moderation','@system'}
own=collections.defaultdict(list); case=collections.defaultdict(collections.Counter)
for ts,nick,text in c.execute(f"SELECT epoch(ts), nick, text FROM {src} WHERE lower(nick) IN (SELECT unnest(?)) ORDER BY ts",[list(low)]).fetchall(): own[low[nick.lower()]].append((ts,text)); case[low[nick.lower()]][nick]+=1
last=c.execute(f"SELECT max(ts), count(*) FROM {src}").fetchone()
real={n:(case[n].most_common(1)[0][0] if case[n] else n) for n in NAMES}; alias={v:n for n,v in real.items()}; alias.update({n:n for n in NAMES}); ALL=list(alias)
rx='(^|[^A-Za-z0-9_])('+'|'.join(sorted(map(re.escape,ALL),key=len,reverse=True))+')($|[^A-Za-z0-9_])'
tok=re.compile(r'[A-Za-z0-9_]+')
rep=collections.defaultdict(list); nameset=set(ALL)
for ts,nick,text in c.execute(f"SELECT epoch(ts), nick, text FROM {src} WHERE regexp_matches(text, ?) ORDER BY ts",[rx]).fetchall():
    if nick.lower() in BOTS: continue
    ts_=set(text.split()); em=ts_&EMOTES
    if not em: continue
    for n in {alias[w] for w in set(tok.findall(text))&nameset}:
        if nick.lower()!=n.lower(): rep[n].append((ts,nick.lower(),em))
out={}
for n in NAMES:
    msgs=own[n]; days=len({int(t//86400) for t,_ in msgs}); cnt=collections.Counter(); 
    for _,x in msgs:
        for w in x.split():
            if w in EMOTES: cnt[w]+=1
    # The most people naming them with one same emote inside 90 seconds.
    byE=collections.defaultdict(list)
    for t,who,em in rep[n]:
        for e in em: byE[e].append((t,who))
    best=None
    for e,L in byE.items():
        a=0; inw=collections.Counter()
        for t,who in L:
            inw[who]+=1
            while L[a][0]<t-90:
                inw[L[a][1]]-=1
                if not inw[L[a][1]]: del inw[L[a][1]]
                a+=1
            if best is None or len(inw)>best[0]: best=(len(inw),e,L[a][0])
    out[n]={'nick':real[n],'emotes':cnt.most_common(3),'wave':best and {'people':best[0],'emote':best[1],'at':best[2]}}
print(json.dumps({'last':str(last[0]),'rows':last[1],'people':out},ensure_ascii=False))

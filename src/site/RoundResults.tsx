import { useEffect, useState } from "react";
import { Emote } from "@/lab/Emote";
import { RetryImg } from "@/lab/RetryImg";
import { type AwardResult, Runoff, pointsText, toAwardResult } from "@/lab/Summary";
import { DGGER, isEarlierRound, roundLabel } from "@/lib/dgger";
import type { Places } from "@/lib/voting";
import type { Me } from "@/site/Site";

type Round = AwardResult & { through: Record<string, string> };
type Voted = { id: string; title: string; ranked: boolean; picks: string[] };

/** Rows shown before "Show everyone" (the wildcards have 77). */
const SHORT = 10;
const muted = { color: "var(--muted)" };
/** Some nominees' titles start with their number on rinlux's list. */
const nameOf = (title: string) => title.replace(/^\d+\.\s*/, "").trim() || title;

/**
 * The Results page before the reveal: DGGer's wildcards and groups that have
 * closed, newest first, with the visitor's own vote marked in them; then
 * their votes in the other awards, whose results stay secret until the
 * stream (the server never sends those, src/lib/round-results.ts).
 */
export function RoundResults({ me, year, onHome }: { me: Me; year?: string; onHome: (e: React.MouseEvent) => void }) {
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [places, setPlaces] = useState<Record<string, Places>>({});
  const [others, setOthers] = useState<Voted[]>([]);
  useEffect(() => {
    fetch("/api/vote/rounds")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: any[]) => setRounds(d.map((c) => ({ ...toAwardResult(c), through: c.through })).reverse()))
      .catch(() => setRounds([]));
    if (!me) return;
    const json = (url: string) => fetch(url).then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : null));
    Promise.all([json("/api/vote/places"), json("/api/nominees")])
      .then(([mine, awards]: [Record<string, Places> | null, any[] | null]) => {
        if (!mine) return;
        setPlaces(mine);
        setOthers(
          (awards ?? [])
            .filter((a) => mine[a.id] && !isEarlierRound(a.id))
            .map((a) => ({
              id: a.id,
              title: a.title,
              ranked: a.votingStyle === "ranked",
              picks: mine[a.id]!.flat().map((id) => a.options.find((o: any) => o.id === id)?.title ?? id),
            })),
        );
      })
      .catch(() => {});
  }, [me]);

  if (rounds === null) return <div className="cozy-panel p-8">Loading…</div>;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="cozy-panel space-y-3 p-6">
        <h2 className="flex items-center gap-3 text-3xl font-black">
          <Emote name="PepoG" size={1.2} title="" /> {rounds.length ? `Results so far${year ? `, ${year}` : ""}` : "The results come out after the show."}
        </h2>
        {rounds.length > 0 && (
          <p className="font-semibold">
            The DGGer wildcards and groups, each shown once its vote has closed. The DGGer of the Year final and every other award stay
            secret until the reveal on stream.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {!me && (
            <a className="cozy-btn primary" href="/signin?next=/results">
              Sign in to see your own votes
            </a>
          )}
          {!rounds.length && (
            <a className="cozy-btn" href="/" onClick={onHome}>
              Back to the front page
            </a>
          )}
        </div>
      </section>
      {rounds.map((r) => (
        <RoundSection key={r.id} round={r} mine={places[r.id]} signedIn={!!me} />
      ))}
      {others.length > 0 && (
        <section className="cozy-panel space-y-3 p-6">
          <h2 className="text-2xl font-black">Your votes in the other awards</h2>
          <p className="font-semibold" style={muted}>
            Only you can see these. The winners are revealed on stream.
          </p>
          <ul className="space-y-1.5">
            {others.map((a) => (
              <li key={a.id} className="rounded-2xl px-3 py-2" style={{ background: "var(--cream)" }}>
                <span className="block font-extrabold">{a.title}</span>
                <span className="block text-sm font-semibold wrap-anywhere" style={muted}>
                  {a.picks.map((p, i) => (a.ranked ? `${i + 1}. ${nameOf(p)}` : nameOf(p))).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function RoundSection({ round: r, mine, signedIn }: { round: Round; mine?: Places; signedIn: boolean }) {
  const [all, setAll] = useState(false);
  const group = DGGER.groups.includes(r.id);
  const value = (id: string) => {
    const s = r.standings.find((x) => x.id === id);
    return (r.points ? s?.points : s?.count) ?? 0;
  };
  const most = Math.max(1, ...r.standings.map((s) => value(s.id)));
  /** The place each nominee has on the visitor's ballot; equals share it. */
  const place = new Map<string, number>();
  let next = 1;
  for (const g of mine ?? []) {
    for (const id of g) place.set(id, next);
    next += g.length;
  }
  const name = (id: string) => nameOf(r.standings.find((s) => s.id === id)?.title ?? id);
  const shown = all ? r.standings : r.standings.slice(0, group ? undefined : SHORT);
  const through = r.standings.filter((s) => r.through[s.id]);
  return (
    <section id={`award-${r.id}`} className="cozy-panel space-y-4 p-4 sm:p-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-2xl font-black">{r.title}</h2>
          <span className="cozy-chip">{(r.total ?? 0).toLocaleString()} voters</span>
        </div>
        {through.length > 0 && (
          <p className="text-lg font-black">
            Through to the {group ? "final" : "groups"}: {through.map((s) => nameOf(s.title)).join(", ")}
          </p>
        )}
        {mine ? (
          <p className="font-semibold">
            <span className="font-extrabold">Your vote:</span>{" "}
            {mine.map((g) => `${place.get(g[0]!)}. ${g.map(name).join(" = ")}`).join(", ")}
          </p>
        ) : (
          signedIn && (
            <p className="font-semibold" style={muted}>
              You didn't vote in this one.
            </p>
          )
        )}
      </header>
      <ol className="space-y-1.5">
        {shown.map((s) => {
          const on = place.get(s.id);
          const to = r.through[s.id];
          return (
            <li
              key={s.id}
              className="grid grid-cols-[1.25rem_2.25rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-2xl px-1 py-1.5 sm:grid-cols-[1.75rem_2.75rem_minmax(0,1fr)_auto] sm:gap-x-3 sm:px-2"
              style={{ background: on ? "var(--highlight)" : undefined }}
            >
              <span className="hand text-right text-xl font-bold" style={muted}>
                {r.standings.indexOf(s) + 1}
              </span>
              <span className="flex h-7 w-full items-center justify-center overflow-hidden rounded-md" style={{ background: "var(--cream)" }}>
                {s.image ? <RetryImg src={s.image} alt="" className="h-full w-full object-cover" loading="lazy" /> : s.emote && <Emote name={s.emote} size={0.85} />}
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-bold wrap-anywhere">{nameOf(s.title)}</span>
                  {to && <span className="cozy-chip coral">To {roundLabel(to)}</span>}
                  {on && <span className="cozy-chip green">Your #{on}</span>}
                </div>
                <span className="block h-2.5 overflow-hidden rounded-full" style={{ background: "var(--panel-border)" }}>
                  <span className="block h-full rounded-full" style={{ width: `${(value(s.id) / most) * 100}%`, background: to ? "var(--coral)" : "var(--primary)" }} />
                </span>
              </div>
              <span className="hand text-right text-lg font-bold tabular-nums">
                {r.points ? (
                  <>
                    <span className="sm:hidden">{s.points ?? 0}</span>
                    <span className="max-sm:hidden">{pointsText(s.points ?? 0)}</span>
                  </>
                ) : (
                  <>
                    {(s.count ?? 0).toLocaleString()}
                    <span className="max-sm:hidden"> · {s.percentage}%</span>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {r.standings.length > shown.length || all ? (
        <button type="button" className="cozy-btn" onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? `Show the top ${SHORT}` : `Show all ${r.standings.length}`}
        </button>
      ) : null}
      <p className="text-sm font-semibold" style={muted}>
        {r.points
          ? "The numbers are points. Each ballot is a top 10: 10 points for 1st down to 1 for 10th."
          : `The numbers are first choices. The order comes from the runoff: whoever is last goes out and their votes move on, until ${DGGER.groupThrough} are left.`}
      </p>
      {!r.points && r.rounds && r.rounds.length > 0 && <Runoff award={r} />}
    </section>
  );
}

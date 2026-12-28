import { useEffect, useState } from "react";
import { Emote } from "@/lab/Emote";
import { RetryImg } from "@/lab/RetryImg";
import { DGGER, isEarlierRound, roundLabel } from "@/lib/dgger";
import type { RoundResult } from "@/lib/round-results";
import type { Places } from "@/lib/voting";
import type { Me } from "@/site/Site";

type Voted = { id: string; title: string; single: boolean; places: string[][] };

const muted = { color: "var(--muted)" };
/** Some nominees' titles start with their number on rinlux's list. */
const nameOf = (title: string) => title.replace(/^\d+\.\s*/, "").trim() || title;

/** A ballot in a line: "1. Ana, 2. Bo = Cy, 4. Dee"; without numbers for an award without an order. */
function ballotText(v: Voted) {
  if (v.single) return v.places.flat().join(", ");
  let next = 1;
  return v.places
    .map((g) => {
      const at = next;
      next += g.length;
      return `${at}. ${g.join(" = ")}`;
    })
    .join(", ");
}

/**
 * The Results page before the reveal: who went through from DGGer's wildcards
 * and groups that have closed, newest first, each with the visitor's own
 * vote; then their votes in the other awards. Votes, places and every other
 * result stay on the server until after the show (src/lib/round-results.ts).
 */
export function RoundResults({ me, year, onHome }: { me: Me; year?: string; onHome: (e: React.MouseEvent) => void }) {
  const [rounds, setRounds] = useState<RoundResult[] | null>(null);
  const [votes, setVotes] = useState<Voted[] | null>(null);
  useEffect(() => {
    fetch("/api/vote/rounds")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: RoundResult[]) => setRounds(d.reverse()))
      .catch(() => setRounds([]));
    if (!me) return;
    const json = (url: string) => fetch(url).then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : null));
    Promise.all([json("/api/vote/places"), json("/api/nominees")])
      .then(([mine, awards]: [Record<string, Places> | null, any[] | null]) => {
        if (!mine || !awards) return;
        setVotes(
          awards
            .filter((a) => mine[a.id])
            .map((a) => ({
              id: a.id,
              title: a.title,
              single: a.votingStyle !== "ranked" && a.votingStyle !== "points",
              places: mine[a.id]!.map((g) => g.map((id) => nameOf(a.options.find((o: any) => o.id === id)?.title ?? id))),
            })),
        );
      })
      .catch(() => {});
  }, [me]);

  if (rounds === null) return <div className="cozy-panel p-8">Loading…</div>;
  const others = (votes ?? []).filter((v) => !isEarlierRound(v.id));
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="cozy-panel space-y-3 p-6">
        <h2 className="flex items-center gap-3 text-3xl font-black">
          <Emote name="PepoG" size={1.2} title="" /> {rounds.length ? `Results so far${year ? `, ${year}` : ""}` : "The results come out after the show."}
        </h2>
        {rounds.length > 0 && (
          <p className="font-semibold">
            Who went through from the DGGer wildcards and groups, once each vote has closed. The full rankings and every other result come
            out after the show.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 empty:hidden">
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
        <RoundSection key={r.id} round={r} vote={votes && (votes.find((v) => v.id === r.id) ?? "none")} />
      ))}
      {others.length > 0 && (
        <section className="cozy-panel space-y-3 p-6">
          <h2 className="text-2xl font-black">Your votes in the other awards</h2>
          <p className="font-semibold" style={muted}>
            Only you can see these. The winners are revealed on stream.
          </p>
          <ul className="space-y-1.5">
            {others.map((v) => (
              <li key={v.id} className="rounded-2xl px-3 py-2" style={{ background: "var(--cream)" }}>
                <span className="block font-extrabold">{v.title}</span>
                <span className="block text-sm font-semibold wrap-anywhere" style={muted}>
                  {ballotText(v)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** One round: who went through, in ballot order, and the visitor's vote (null: not known, so nothing is said). */
function RoundSection({ round: r, vote }: { round: RoundResult; vote: Voted | "none" | null }) {
  const group = DGGER.groups.includes(r.id);
  return (
    <section id={`award-${r.id}`} className="cozy-panel space-y-4 p-4 sm:p-6">
      <header>
        <h2 className="text-2xl font-black">{r.title}</h2>
        <p className="font-semibold" style={muted}>
          Through to the {group ? "final" : "groups"}, in no particular order:
        </p>
      </header>
      <ul className="grid gap-2 sm:grid-cols-2">
        {r.through.map((n) => (
          <li key={n.id} className="flex items-center gap-3 rounded-2xl px-3 py-2" style={{ background: "var(--highlight)" }}>
            <span className="flex h-9 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md" style={{ background: "var(--cream)" }}>
              {n.image ? <RetryImg src={n.image} alt="" className="h-full w-full object-cover" loading="lazy" /> : n.emote && <Emote name={n.emote} size={1} />}
            </span>
            <span className="min-w-0 flex-1 text-lg font-extrabold wrap-anywhere">{nameOf(n.title)}</span>
            {!group && <span className="cozy-chip coral shrink-0">{roundLabel(n.to)}</span>}
          </li>
        ))}
      </ul>
      {vote && (
        <p className="font-semibold wrap-anywhere" style={vote === "none" ? muted : undefined}>
          {vote === "none" ? (
            "You didn't vote in this one."
          ) : (
            <>
              <span className="font-extrabold">Your vote:</span> {ballotText(vote)}
            </>
          )}
        </p>
      )}
    </section>
  );
}

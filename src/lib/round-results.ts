// The results visitors may see before the reveal (asked by voters,
// 2026-12-27): DGGer's wildcards and groups, each once its own voting has
// closed. Pure, so what gets out is easy to check. Never the final or any
// other award, whatever its dates: those are revealed on stream.
import { DGGER, isEarlierRound } from "@/lib/dgger";
import type { SiteTimes, Timing } from "@/lib/rounds";
import type { ResultsData } from "@/lib/types";
import { runoffTop } from "@/lib/voting";

/** The awards whose results are out already: a DGGer round before the final, with its own closing time, past. */
export function closedRounds<T extends Timing>(awards: T[], site: SiteTimes, now: number): T[] {
  if (site.viewingMode === "locked") return [];
  return awards.filter((a) => isEarlierRound(a.id) && a.closesAt != null && now > a.closesAt);
}

/** A round's results, with who went through and to which award (id to award id). */
export type RoundResult = ResultsData[number] & { through: Record<string, string> };

/**
 * A group's results as DGGer counts them: the runoff stops when two are left
 * and both go through, instead of going on to one winner. Best last, like
 * the other results.
 */
export function asGroup(result: ResultsData[number], ballots: string[][]): ResultsData[number] & { top: string[] } {
  const r = runoffTop(result.options.map((o) => o.id), ballots, DGGER.groupThrough);
  // Everyone tied at the cut goes through (src/server/auto-advance.ts).
  const top = ballots.length ? [...r.top, ...r.tied] : [];
  const first = r.rounds[0]?.counts ?? {};
  const outIn = new Map<string, number>();
  r.rounds.forEach((round, i) => round.eliminated.forEach((id) => outIn.set(id, i)));
  const place = (id: string) => (top.includes(id) ? r.rounds.length + top.length - top.indexOf(id) : (outIn.get(id) ?? -1));
  const options = [...result.options]
    .sort((a, b) => place(a.id) - place(b.id) || (first[a.id] ?? 0) - (first[b.id] ?? 0))
    .map((o) => ({ ...o, isWinner: top.includes(o.id) }));
  return { ...result, options, runoff: { rounds: r.rounds, winners: top }, top };
}

// What visitors may see before the reveal: who went through from DGGer's
// wildcards and groups, each once its own voting has closed. No votes, points
// or order: those come out with everything else after the show (rinlux,
// 2026-12-28). Pure, so what gets out is easy to check. Never the final or
// any other award, whatever its dates: those are revealed on stream.
import { DGGER, isEarlierRound } from "@/lib/dgger";
import type { SiteTimes, Timing } from "@/lib/rounds";
import { runoffTop } from "@/lib/voting";

/** The awards that are out already: a DGGer round before the final, with its own closing time, past. */
export function closedRounds<T extends Timing>(awards: T[], site: SiteTimes, now: number): T[] {
  if (site.viewingMode === "locked") return [];
  return awards.filter((a) => isEarlierRound(a.id) && a.closesAt != null && now > a.closesAt);
}

/** Someone who went through, and the award they went to. */
export type Through = { id: string; title: string; emote: string | null; image: string | null; to: string };
/** A closed round: only who went through, in the order they were on the ballot. */
export type RoundResult = { id: string; title: string; through: Through[] };

/** Who goes through from a group: the runoff's last two, and everyone tied at the cut (src/server/auto-advance.ts). */
export function groupThrough(ids: string[], ballots: string[][]): Set<string> {
  if (!ballots.length) return new Set();
  const r = runoffTop(ids, ballots, DGGER.groupThrough);
  return new Set([...r.top, ...r.tied]);
}

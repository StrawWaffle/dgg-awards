// GET /api/vote/rounds: the results of DGGer's rounds that have closed
// (src/lib/round-results.ts decides which), public before the reveal.
import { getCategoryBallots, getCategoryNominees, getConfig, getTimings, getVotingResults } from "@/lib/data/driver";
import { DGGER, advancedTo } from "@/lib/dgger";
import { type RoundResult, asGroup, closedRounds } from "@/lib/round-results";
import { nowS } from "@/lib/util";
import { withMediaUrls } from "@/server/present";

/** Counted at most once a minute, however many are looking: a closed vote doesn't change. */
const KEEP = 60;
let kept: { key: string; at: number; data: Promise<RoundResult[]> } | null = null;

async function count(ids: string[]): Promise<RoundResult[]> {
  const results = await getVotingResults(ids);
  const next = [...DGGER.groups, DGGER.final];
  const nominees = await Promise.all(next.map(async (id) => ({ id, nominees: (await getCategoryNominees(id)).map((o) => o.id) })));
  return Promise.all(
    results
      .filter((r) => r.totalVotes > 0)
      .map(async (r) => {
        // Only this round's own nominees: the others in the next round may not be public yet.
        const own = new Set(r.options.map((o) => o.id));
        const moved = Object.fromEntries([...advancedTo({ id: r.categoryId }, nominees)].filter(([id]) => own.has(id)));
        let through = moved;
        let result = r;
        if (DGGER.groups.includes(r.categoryId)) {
          const ballots = [...(await getCategoryBallots(r.categoryId)).values()].map((b) => b.sort((x, y) => x.rank - y.rank).map((v) => v.id));
          const { top, ...group } = asGroup(r, ballots);
          result = group;
          // The groups go to the final together, days after the first closes: until then, who will.
          if (!nominees.find((n) => n.id === DGGER.final)!.nominees.length) through = Object.fromEntries(top.map((id) => [id, DGGER.final]));
        }
        return { ...result, through, options: result.options.map((o) => ({ ...o, payload: withMediaUrls(o.payload) })) };
      }),
  );
}

export async function getRoundResults(now = nowS()): Promise<RoundResult[]> {
  const ids = closedRounds(await getTimings(), await getConfig(), now).map((a) => a.id);
  if (!ids.length) return [];
  const key = ids.join();
  if (!kept || kept.key !== key || now - kept.at >= KEEP) {
    const data = count(ids);
    kept = { key, at: now, data };
    data.catch(() => (kept = null));
  }
  return kept.data;
}

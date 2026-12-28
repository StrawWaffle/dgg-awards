// GET /api/vote/rounds: who went through from DGGer's rounds that have closed
// (src/lib/round-results.ts decides which), public before the reveal. Only
// names and pictures leave the server, never votes or places.
import { getCategory, getCategoryBallots, getCategoryNominees, getConfig, getTimings } from "@/lib/data/driver";
import { DGGER, advancedTo } from "@/lib/dgger";
import { type RoundResult, closedRounds, groupThrough } from "@/lib/round-results";
import { nowS } from "@/lib/util";
import { withMediaUrls } from "@/server/present";

/** Counted at most once a minute, however many are looking: a closed vote doesn't change. */
const KEEP = 60;
let kept: { key: string; at: number; data: Promise<RoundResult[]> } | null = null;

async function count(ids: string[]): Promise<RoundResult[]> {
  const next = await Promise.all(
    [...DGGER.groups, DGGER.final].map(async (id) => ({ id, nominees: (await getCategoryNominees(id)).map((o) => o.id) })),
  );
  const finalSet = next.find((n) => n.id === DGGER.final)!.nominees.length > 0;
  const rounds = await Promise.all(
    ids.map(async (id) => {
      const nominees = await getCategoryNominees(id);
      let to = advancedTo({ id }, next);
      // The groups go to the final together, days after the first closes: until then, who will.
      if (DGGER.groups.includes(id) && !finalSet) {
        const ballots = [...(await getCategoryBallots(id)).values()].map((b) => b.sort((x, y) => x.rank - y.rank).map((v) => v.id));
        to = new Map([...groupThrough(nominees.map((o) => o.id), ballots)].map((n) => [n, DGGER.final]));
      }
      return {
        id,
        title: (await getCategory(id))?.title ?? id,
        through: nominees
          .filter((o) => to.has(o.id))
          .map((o) => ({
            id: o.id,
            title: o.title,
            emote: o.emote ?? null,
            image: withMediaUrls(o).thumbnailUrl ?? (o.imageId ? `/Media/${o.imageId}` : null),
            to: to.get(o.id)!,
          })),
      };
    }),
  );
  return rounds.filter((r) => r.through.length > 0);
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

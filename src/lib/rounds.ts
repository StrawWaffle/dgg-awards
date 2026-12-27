// Which awards can be voted on now. Pure, shared by the server and the site.
//
// Most awards follow the site's voting dates (Settings). An award can have
// its own (`opensAt`/`closesAt`), and awards can belong to a round (`round`,
// a name such as "DGGer group stage"). While a round is open, only that
// round's awards can be voted on, on a page of their own (rinlux,
// 2026-11-20: the DGGer wildcards and group stage come before the main vote,
// with no voting on anything else). Awards with no nominees yet (the final,
// before the groups advance) can't be voted on.

export type Timing = {
  id: string;
  /** For a round whose awards open on different days: what the front page calls each. */
  title?: string;
  round?: string | null;
  opensAt?: number | null;
  closesAt?: number | null;
  /** How many nominees it has; an empty award is never open. */
  nominees?: number;
  /** Shown at the end, not voted on (Bonus memes): never open. */
  showcase?: boolean;
};
export type SiteTimes = { startTime?: string | number | null; endTime?: string | number | null; viewingMode?: string | null };
/**
 * A round's dates. `windows`: each award's own, when they differ (DGGer's
 * groups, one a day: rinlux, 2026-12-18), so the front page can say which is
 * open and when it closes.
 */
export type Round = { name: string; opensAt: number; closesAt: number; windows?: Window[] };
export type Window = { title: string; opensAt: number; closesAt: number };

const num = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v) || null);

/** An award's voting window in seconds: its own, or the site's. */
export function windowOf(award: Timing, site: SiteTimes) {
  return { opensAt: award.opensAt ?? num(site.startTime), closesAt: award.closesAt ?? num(site.endTime) };
}

/** Within its window, the site in voting mode, and with nominees. */
export function awardOpen(award: Timing, site: SiteTimes, now: number) {
  if (site.viewingMode !== "voting" || award.nominees === 0 || award.showcase) return false;
  const { opensAt, closesAt } = windowOf(award, site);
  return opensAt !== null && closesAt !== null && now >= opensAt && now <= closesAt;
}

/**
 * In a round that has its own dates. A round without dates yet votes with
 * the main vote, like any other award, so it can't shut the others out.
 */
export const inARound = (a: Pick<Timing, "round" | "opensAt" | "closesAt">) => !!a.round && a.opensAt != null && a.closesAt != null;

/**
 * The awards that can be voted on now: the open ones, except that while any
 * round is open, only the awards of open rounds.
 */
export function votableNow<T extends Timing>(awards: T[], site: SiteTimes, now: number): T[] {
  const open = awards.filter((a) => awardOpen(a, site, now));
  const inRound = open.filter(inARound);
  return inRound.length > 0 ? inRound : open;
}

/**
 * The awards whose nominees visitors may see. In voting mode, only those whose
 * window has opened: the rest may still be drafts (2026-12-23: the wildcards
 * open two weeks before the main vote, whose nominees rinlux is still
 * collecting). Showcases come with the results. In other modes, all of them.
 */
export function shownNow<T extends Timing>(awards: T[], site: SiteTimes, now: number): T[] {
  if (site.viewingMode !== "voting") return awards;
  return awards.filter((a) => {
    const { opensAt } = windowOf(a, site);
    return !a.showcase && opensAt !== null && now >= opensAt;
  });
}

/** The awards being voted on now or still to be, in voting mode: those whose nominees can still do something about their card. */
export function notOverYet<T extends Timing>(awards: T[], site: SiteTimes, now: number): T[] {
  if (site.viewingMode !== "voting") return [];
  return awards.filter((a) => {
    const { closesAt } = windowOf(a, site);
    return !a.showcase && (closesAt === null || now <= closesAt);
  });
}

/** Each round with its dates (the earliest opening and latest closing of its awards). */
export function roundsOf(awards: Timing[]): Round[] {
  const rounds = new Map<string, Round & { windows: Window[] }>();
  for (const a of awards) {
    if (!a.round || a.opensAt == null || a.closesAt == null) continue;
    const r = rounds.get(a.round);
    const w = { title: a.title ?? a.id, opensAt: a.opensAt, closesAt: a.closesAt };
    rounds.set(
      a.round,
      r
        ? { name: a.round, opensAt: Math.min(r.opensAt, a.opensAt), closesAt: Math.max(r.closesAt, a.closesAt), windows: [...r.windows, w] }
        : { name: a.round, opensAt: a.opensAt, closesAt: a.closesAt, windows: [w] },
    );
  }
  return [...rounds.values()]
    .map(({ windows, ...r }) => {
      const mixed = windows.some((w) => w.opensAt !== r.opensAt || w.closesAt !== r.closesAt);
      return mixed ? { ...r, windows: windows.sort((a, b) => a.opensAt - b.opensAt) } : r;
    })
    .sort((a, b) => a.opensAt - b.opensAt);
}

/**
 * The round open now, if any. One whose awards open on different days is
 * open only while one of them is (not in a gap between them).
 */
export const roundNow = (rounds: Round[], now: number) =>
  rounds.find((r) => now >= r.opensAt && now <= r.closesAt && (!r.windows || r.windows.some((w) => now >= w.opensAt && now <= w.closesAt)));

/**
 * What's open in a round now: its awards' own window when they differ (its
 * title and closing; the earliest closing if two overlap), else the round's.
 */
export function openPart(round: Round, now: number): { name: string; closesAt: number } {
  const open = (round.windows ?? []).filter((w) => now >= w.opensAt && now <= w.closesAt).sort((a, b) => a.closesAt - b.closesAt);
  if (!round.windows || open.length === 0) return { name: round.name, closesAt: round.closesAt };
  return { name: open.map((w) => w.title).join(" and "), closesAt: open[0]!.closesAt };
}

/** Whether any round, or a day of one, has closed: there are results to see before the reveal (src/lib/round-results.ts). */
export const anyClosed = (rounds: Round[], now: number) => rounds.some((r) => now > r.closesAt || (r.windows ?? []).some((w) => now > w.closesAt));

/** The part of a round that opens next: the first of these windows still to open. */
export const nextPart = (windows: Window[] | undefined, now: number) =>
  (windows ?? []).filter((w) => w.opensAt > now).sort((a, b) => a.opensAt - b.opensAt)[0];

/** When voting first opens: the earliest of the site's start and the rounds'. */
export function firstOpening(site: SiteTimes, rounds: Round[]) {
  const times = [num(site.startTime), ...rounds.map((r) => r.opensAt)].filter((t): t is number => t !== null);
  return times.length ? Math.min(...times) : null;
}

/** The next time voting opens after `now` (a round, or the main vote), if any. */
export function nextOpening(site: SiteTimes, rounds: Round[], now: number) {
  // A round whose awards open on different days opens again with each.
  const parts = rounds.flatMap((r) => (r.windows ? r.windows.map((w) => ({ name: w.title, at: w.opensAt })) : [{ name: r.name, at: r.opensAt }]));
  const times = [num(site.startTime), ...parts.map((p) => p.at)].filter((t): t is number => t !== null && t > now);
  if (!times.length) return null;
  const at = Math.min(...times);
  return { at, name: parts.find((p) => p.at === at)?.name ?? null };
}

/** One step of the year's voting, for the front page: a round, or the main vote. */
export type VotingStep = {
  /** Which it is, to say what it's about; `round` for one we have no words for. */
  kind: "wildcards" | "groups" | "round" | "main";
  name: string;
  opensAt: number;
  closesAt: number | null;
  /** `next`: the first still to come. */
  state: "done" | "now" | "next" | "later";
  /** A round whose awards open on different days: each one's. */
  parts: Window[];
};

/**
 * The year's voting in order: the rounds, then the main vote. Only with
 * rounds that have dates; otherwise there's one vote and nothing to explain.
 */
export function votingSteps(site: SiteTimes, rounds: Round[], now: number): VotingStep[] {
  if (!rounds.length) return [];
  const main = num(site.startTime);
  const list: Omit<VotingStep, "state">[] = [
    ...rounds.map((r) => ({
      kind: /wildcard/i.test(r.name) ? ("wildcards" as const) : /group/i.test(r.name) ? ("groups" as const) : ("round" as const),
      name: r.name,
      opensAt: r.opensAt,
      closesAt: r.closesAt,
      parts: r.windows ?? [],
    })),
    ...(main === null ? [] : [{ kind: "main" as const, name: "All the awards", opensAt: main, closesAt: num(site.endTime), parts: [] }]),
  ].sort((a, b) => a.opensAt - b.opensAt);
  let found = false;
  return list.map((s) => {
    if (s.closesAt !== null && now > s.closesAt) return { ...s, state: "done" };
    if (now >= s.opensAt && site.viewingMode === "voting") return { ...s, state: "now" };
    const state = found ? "later" : "next";
    found = true;
    return { ...s, state };
  });
}

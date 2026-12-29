import { type Window, nextPart } from "@/lib/rounds";
import { siteDay } from "@/lib/zoned";

// DGGer's awards (rinlux, 2026-11-20): the wildcards, the five groups and the
// final. Shared by the server (advancing, profiles) and the site (profiles on
// the vote page). Their nominees are chatters, named by destiny.gg username.
export const DGGER = {
  wildcards: "dgger_wildcards",
  groups: ["dgger_group_a", "dgger_group_b", "dgger_group_c", "dgger_group_d", "dgger_group_e"],
  final: "dgger",
  /** Wildcards through: one per group. */
  wildcardsThrough: 5,
  /** Through from each group. */
  groupThrough: 2,
};

/** An award whose nominees are chatters, so the vote can show their destiny.gg profile. */
export const isChatterAward = (id: string) => id === DGGER.wildcards || id === DGGER.final || DGGER.groups.includes(id);

/** A chatter's bio on destiny.gg; its own placeholder counts as none. */
export const bioOf = (bio: string | null | undefined) => (bio && !/^it'?s a secret/i.test(bio.trim()) ? bio : null);

/** A round before the final: the wildcards or a group. The results show these under the final. */
export const isEarlierRound = (id: string) => id === DGGER.wildcards || DGGER.groups.includes(id);

/** Where an earlier round's nominees go through to: the wildcards to the groups, a group to the final. */
export const nextRoundOf = (id: string): string[] =>
  id === DGGER.wildcards ? DGGER.groups : DGGER.groups.includes(id) ? [DGGER.final] : [];

/**
 * What a voter reads once everything on the page is voted on. The wildcards'
 * and groups' winners go on to the next vote; only the main vote's are
 * revealed on stream. The groups' date is the announced one (Miami's), as on the front page.
 */
export function thanksFor(awards: { id: string; closesAt?: number | null }[], rounds: { opensAt: number; windows?: Window[] }[]): string {
  const wildcards = awards.find((a) => a.id === DGGER.wildcards);
  if (wildcards) {
    const opens = rounds.map((r) => r.opensAt).filter((at) => at >= (wildcards.closesAt ?? Infinity));
    const from = opens.length ? `, which open for voting on ${siteDay(Math.min(...opens))}` : "";
    return `Your top 10 is in. The top ${DGGER.wildcardsThrough} wildcards join the groups${from}.`;
  }
  if (awards.length > 0 && awards.every((a) => DGGER.groups.includes(a.id))) {
    // A group a day: say when the next one opens, or people think that was it.
    const closes = Math.max(...awards.map((a) => a.closesAt ?? Infinity));
    const next = nextPart(rounds.flatMap((r) => r.windows ?? []), closes);
    return `Your vote is in. The top ${DGGER.groupThrough} of each group go through to the DGGer of the Year final.${next ? ` Come back on ${siteDay(next.opensAt)} for ${next.title}.` : ""}`;
  }
  return "Every award is in. The winners are revealed on stream.";
}

/**
 * Who advanced from `award`, and to which award: its nominees found in the
 * next round. Advancing copies a nominee with the same id (src/server/advance.ts).
 */
export function advancedTo(award: { id: string }, all: { id: string; nominees: string[] }[]): Map<string, string> {
  const to = new Map<string, string>();
  for (const a of all) if (nextRoundOf(award.id).includes(a.id)) for (const n of a.nominees) to.set(n, a.id);
  return to;
}

/** A short name for where a chatter advanced to: "Group C", or "the final". */
export function roundLabel(id: string) {
  const g = DGGER.groups.indexOf(id);
  return g >= 0 ? `Group ${"ABCDE"[g]}` : id === DGGER.final ? "the final" : id;
}

/**
 * The awards as the results show them: DGGer's earlier rounds come out of
 * the list and go under the final, once the final is in it. Without the
 * final (before the groups advance), everything stays as it is.
 */
export function splitEarlierRounds<T extends { id: string }>(awards: T[]): { main: T[]; earlier: T[] } {
  if (!awards.some((a) => a.id === DGGER.final)) return { main: awards, earlier: [] };
  return { main: awards.filter((a) => !isEarlierRound(a.id)), earlier: awards.filter((a) => isEarlierRound(a.id)) };
}

export type Pick = { from: string; id: string; to: string };

/**
 * The picks in the order their own rounds listed them. The plan has them best
 * first, and the next round's list is public: in that order it would give
 * away who won each group before the full results are out.
 */
export function inListOrder(picks: Pick[], rounds: { id: string; nominees: string[] }[]): Pick[] {
  const at = new Map(rounds.flatMap((r) => r.nominees.map((n) => `${r.id}/${n}`)).map((key, i) => [key, i]));
  const place = (p: Pick) => at.get(`${p.from}/${p.id}`) ?? Infinity;
  return [...picks].sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)));
}

/** Shuffled copy (the wildcards' draw into the groups). */
function shuffled<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * The picks with everyone tied at the cut let through, for the automatic
 * advance. Wildcards are drawn into the groups one each; any more than five
 * (a tie) go to other groups by draw, so a group can have one extra.
 */
export function picksWithTies(plan: {
  step: "groups" | "final";
  standings: { award: { id: string }; through: string[]; tied: string[] }[];
  targets: { id: string }[];
}): Pick[] {
  if (plan.step === "final") {
    return plan.standings.flatMap((s) => [...s.through, ...s.tied].map((id) => ({ from: s.award.id, id, to: plan.targets[0]!.id })));
  }
  const s = plan.standings[0]!;
  const going = [...s.through, ...s.tied];
  const groups = plan.targets.map((t) => t.id);
  let draw = shuffled(groups);
  const to: string[] = [];
  for (let i = 0; i < going.length; i++) {
    if (i > 0 && i % groups.length === 0) draw = shuffled(groups);
    to.push(draw[i % groups.length]!);
  }
  return going.map((id, i) => ({ from: s.award.id, id, to: to[i]! }));
}

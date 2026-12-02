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

/** A round before the final: the wildcards or a group. The results show these under the final. */
export const isEarlierRound = (id: string) => id === DGGER.wildcards || DGGER.groups.includes(id);

/** Where an earlier round's nominees go through to: the wildcards to the groups, a group to the final. */
export const nextRoundOf = (id: string): string[] =>
  id === DGGER.wildcards ? DGGER.groups : DGGER.groups.includes(id) ? [DGGER.final] : [];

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

import { describe, expect, test } from "bun:test";

import { DGGER, inListOrder, picksWithTies } from "@/lib/dgger";

const standing = (id: string, through: string[], tied: string[], places: number) => ({
  award: { id, title: id },
  rows: [],
  through,
  tied,
  places,
  ballots: 10,
});
const groups = DGGER.groups.map((id) => ({ id, title: id, has: [] }));

describe("advancing with everyone tied at the cut", () => {
  test("five wildcards: one in each group", () => {
    const plan = { step: "groups" as const, standings: [standing(DGGER.wildcards, ["a", "b", "c", "d", "e"], [], 5)], targets: groups, done: false };
    const picks = picksWithTies(plan);
    expect(picks.map((p) => p.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(new Set(picks.map((p) => p.to)).size).toBe(5);
  });
  test("a tie for 5th: all through, the extra drawn into a group of its own", () => {
    for (let run = 0; run < 50; run++) {
      const plan = { step: "groups" as const, standings: [standing(DGGER.wildcards, ["a", "b", "c", "d"], ["e", "f"], 5)], targets: groups, done: false };
      const picks = picksWithTies(plan);
      expect(picks.map((p) => p.id)).toEqual(["a", "b", "c", "d", "e", "f"]);
      const per = DGGER.groups.map((g) => picks.filter((p) => p.to === g).length);
      expect(per.every((n) => n === 1 || n === 2)).toBe(true);
      expect(per.reduce((x, y) => x + y)).toBe(6);
    }
  });
  test("to the final: every group's top 2 and its ties", () => {
    const plan = {
      step: "final" as const,
      standings: DGGER.groups.map((g, i) => standing(g, i === 0 ? ["a1"] : [`${g}1`, `${g}2`], i === 0 ? ["a2", "a3"] : [], 2)),
      targets: [{ id: DGGER.final, title: "final", has: [] }],
      done: false,
    };
    const picks = picksWithTies(plan);
    expect(picks.length).toBe(11);
    expect(picks.every((p) => p.to === DGGER.final)).toBe(true);
    expect(picks.filter((p) => p.from === DGGER.groups[0]).map((p) => p.id)).toEqual(["a1", "a2", "a3"]);
  });
});

test("the next round lists people as their own round did, not by who won", () => {
  const [a, b] = DGGER.groups as [string, string];
  const to = DGGER.final;
  const picks = [
    { from: a, id: "winner", to },
    { from: a, id: "second", to },
    { from: b, id: "first", to },
    { from: b, id: "last", to },
  ];
  const rounds = [
    { id: a, nominees: ["second", "x", "winner"] },
    { id: b, nominees: ["first", "y", "last"] },
  ];
  expect(inListOrder(picks, rounds).map((p) => p.id)).toEqual(["second", "winner", "first", "last"]);
});

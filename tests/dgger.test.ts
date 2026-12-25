import { describe, expect, test } from "bun:test";
import { DGGER, advancedTo, isEarlierRound, nextRoundOf, roundLabel, splitEarlierRounds, thanksFor } from "@/lib/dgger";

const [a, b] = DGGER.groups as [string, string];
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("splitEarlierRounds", () => {
  test("the wildcards and groups go under the final", () => {
    const awards = [{ id: "ally" }, { id: DGGER.wildcards }, { id: a }, { id: b }, { id: DGGER.final }, { id: "drama" }];
    const { main, earlier } = splitEarlierRounds(awards);
    expect(ids(main)).toEqual(["ally", DGGER.final, "drama"]);
    expect(ids(earlier)).toEqual([DGGER.wildcards, a, b]);
  });
  test("without the final, nothing moves", () => {
    const awards = [{ id: "ally" }, { id: DGGER.wildcards }, { id: a }];
    expect(splitEarlierRounds(awards)).toEqual({ main: awards, earlier: [] });
  });
});

describe("rounds", () => {
  test("which awards are earlier rounds, and where they lead", () => {
    expect(isEarlierRound(DGGER.wildcards)).toBe(true);
    expect(isEarlierRound(a)).toBe(true);
    expect(isEarlierRound(DGGER.final)).toBe(false);
    expect(isEarlierRound("ally")).toBe(false);
    expect(nextRoundOf(DGGER.wildcards)).toEqual(DGGER.groups);
    expect(nextRoundOf(a)).toEqual([DGGER.final]);
    expect(nextRoundOf(DGGER.final)).toEqual([]);
  });
  test("who advanced, and to which award: found in the next round", () => {
    const all = [
      { id: DGGER.wildcards, nominees: ["w1", "w2", "w3"] },
      { id: a, nominees: ["w1", "x", "y"] },
      { id: b, nominees: ["w3", "z"] },
      { id: DGGER.final, nominees: ["x", "z"] },
    ];
    const fromWild = advancedTo({ id: DGGER.wildcards }, all);
    expect(fromWild.get("w1")).toBe(a);
    expect(fromWild.get("w3")).toBe(b);
    expect(fromWild.has("w2")).toBe(false);
    expect([...advancedTo({ id: a }, all)]).toEqual([
      ["x", DGGER.final],
      ["z", DGGER.final],
    ]);
    expect(advancedTo({ id: DGGER.final }, all).size).toBe(0);
  });
  test("where they went, in short", () => {
    expect(roundLabel(DGGER.groups[2]!)).toBe("Group C");
    expect(roundLabel(DGGER.final)).toBe("the final");
  });
});

describe("thanksFor", () => {
  // Live's dates: the wildcards on 23 Dec, the groups from 26 Dec (Miami midnights).
  const wildcards = { id: DGGER.wildcards, closesAt: 1798088399 };
  const rounds = [{ opensAt: 1798002000 }, { opensAt: 1798261200 }];
  test("the wildcards say when the groups open", () => {
    expect(thanksFor([wildcards], rounds)).toBe("Your top 10 is in. The top 5 wildcards join the groups, which open for voting on December 26.");
    expect(thanksFor([wildcards], rounds.slice(0, 1))).toBe("Your top 10 is in. The top 5 wildcards join the groups.");
  });
  test("a group goes to the final, and only the main vote is revealed on stream", () => {
    expect(thanksFor([{ id: a }], rounds)).toContain("The top 2 of each group");
    expect(thanksFor([{ id: "ally" }, { id: DGGER.final }], rounds)).toContain("revealed on stream");
  });
  test("a group says which one is next, and the last says nothing of it", () => {
    const day = (i: number) => ({ title: `DGGer Group ${"ABCDE"[i]}`, opensAt: 1798261200 + i * 86400, closesAt: 1798347599 + i * 86400 });
    const daily = [{ opensAt: day(0).opensAt, windows: [0, 1, 2, 3, 4].map(day) }];
    expect(thanksFor([{ id: a, closesAt: day(0).closesAt }], daily)).toEndWith("Come back on December 27 for DGGer Group B.");
    expect(thanksFor([{ id: DGGER.groups[4]!, closesAt: day(4).closesAt }], daily)).toEndWith("final.");
  });
});

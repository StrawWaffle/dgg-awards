import { describe, expect, test } from "bun:test";
import { DGGER, advancedTo, isEarlierRound, nextRoundOf, roundLabel, splitEarlierRounds } from "@/lib/dgger";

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

import { describe, expect, test } from "bun:test";
import { DGGER } from "@/lib/dgger";
import { asGroup, closedRounds } from "@/lib/round-results";

const site = (viewingMode: string) => ({ viewingMode, startTime: 1000, endTime: 2000 });
const all = [DGGER.wildcards, ...DGGER.groups, DGGER.final, "ally"];
const ids = (list: { id: string }[]) => list.map((a) => a.id);

describe("what's out before the reveal", () => {
  test("a round only once it has closed", () => {
    const awards = [
      { id: DGGER.wildcards, closesAt: 100 },
      { id: DGGER.groups[0]!, closesAt: 200 },
      { id: DGGER.groups[1]!, closesAt: 300 },
    ];
    expect(ids(closedRounds(awards, site("voting"), 100))).toEqual([]);
    expect(ids(closedRounds(awards, site("voting"), 200))).toEqual([DGGER.wildcards]);
    expect(ids(closedRounds(awards, site("voting"), 201))).toEqual([DGGER.wildcards, DGGER.groups[0]!]);
  });

  test("never the final or another award, even long closed, and in every mode", () => {
    const awards = all.map((id) => ({ id, round: "x", opensAt: 1, closesAt: 2 }));
    for (const mode of ["voting", "idle", "reviewing"]) {
      expect(ids(closedRounds(awards, site(mode), 9999))).toEqual([DGGER.wildcards, ...DGGER.groups]);
    }
    expect(closedRounds(awards, site("locked"), 9999)).toEqual([]);
  });

  test("a round without its own dates stays in, even after the main vote", () => {
    expect(closedRounds([{ id: DGGER.wildcards }], site("voting"), 9999)).toEqual([]);
  });
});

describe("a group's count", () => {
  const result = (list: string[]) =>
    ({ categoryId: "g", options: list.map((id) => ({ id, title: id, count: 0, percentage: 0, isWinner: false, payload: {} })) }) as any;

  test("stops at two, and both go through, even when one has a majority at once", () => {
    // a has a majority at once; b and d are out together, and d's vote goes to c.
    const g = asGroup(result(["a", "b", "c", "d"]), [["a"], ["a"], ["a"], ["a"], ["b"], ["c"], ["d", "c"], ["c"]]);
    expect(g.top).toEqual(["a", "c"]);
    // Best last.
    expect(g.options.map((o) => o.id).reverse().slice(0, 2)).toEqual(["a", "c"]);
    expect(g.options.filter((o) => o.isWinner).map((o) => o.id).sort()).toEqual(["a", "c"]);
  });

  test("everyone tied for the last place goes through", () => {
    const g = asGroup(result(["a", "b", "c"]), [["a"], ["a"], ["b"], ["c"]]);
    expect(g.top).toEqual(["a", "b", "c"]);
  });

  test("no ballots, nobody through", () => {
    expect(asGroup(result(["a", "b"]), []).top).toEqual([]);
  });
});

import { describe, expect, test } from "bun:test";
import { DGGER } from "@/lib/dgger";
import { closedRounds, groupThrough } from "@/lib/round-results";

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

describe("who goes through from a group", () => {
  const through = (ids: string[], ballots: string[][]) => [...groupThrough(ids, ballots)].sort();

  test("two, even when one has a majority at once", () => {
    // b and d are out together, and d's vote goes to c.
    expect(through(["a", "b", "c", "d"], [["a"], ["a"], ["a"], ["a"], ["b"], ["c"], ["d", "c"], ["c"]])).toEqual(["a", "c"]);
  });

  test("everyone tied for the last place", () => {
    expect(through(["a", "b", "c"], [["a"], ["a"], ["b"], ["c"]])).toEqual(["a", "b", "c"]);
  });

  test("nobody without ballots", () => {
    expect(through(["a", "b"], [])).toEqual([]);
  });
});

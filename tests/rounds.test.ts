import { describe, expect, test } from "bun:test";
import { type Timing, nextOpening, nextPart, notOverYet, openPart, roundNow, roundsOf, shownNow, votableNow, votingSteps } from "@/lib/rounds";

const site = { viewingMode: "voting", startTime: "1000", endTime: "2000" };
const main: Timing = { id: "ally", nominees: 3 };
const wild = { id: "wild", round: "W", opensAt: 100, closesAt: 200, nominees: 60 };
const group = { id: "g", round: "G", opensAt: 300, closesAt: 400, nominees: 12 };
const final: Timing = { id: "final", nominees: 0 };
const ids = (now: number, awards = [main, wild, group, final]) => votableNow(awards, site, now).map((a) => a.id);

describe("votableNow", () => {
  test("a round on its own while it's open, then the main vote", () => {
    expect(ids(150)).toEqual(["wild"]);
    expect(ids(250)).toEqual([]);
    expect(ids(350)).toEqual(["g"]);
    expect(ids(1500)).toEqual(["ally"]);
  });
  test("an award with no nominees is never open", () => {
    expect(ids(1500, [main, { ...final, nominees: 10 }])).toEqual(["ally", "final"]);
    expect(ids(1500, [main, final])).toEqual(["ally"]);
  });
  test("a round without dates votes with the main vote, not instead of it", () => {
    expect(ids(1500, [main, { id: "g2", round: "G", nominees: 12 }])).toEqual(["ally", "g2"]);
  });
  test("nothing outside voting mode", () => {
    expect(votableNow([main, wild], { ...site, viewingMode: "locked" }, 150)).toEqual([]);
  });
});

describe("shownNow: whose nominees visitors may see", () => {
  const bonus: Timing = { id: "bonus", nominees: 1, showcase: true };
  const shown = (now: number, mode = "voting") => shownNow([main, wild, group, final, bonus], { ...site, viewingMode: mode }, now).map((a) => a.id);
  test("in voting mode, not the awards that open later", () => {
    expect(shown(50)).toEqual([]);
    expect(shown(150)).toEqual(["wild"]);
    expect(shown(250)).toEqual(["wild"]);
    expect(shown(350)).toEqual(["wild", "g"]);
    expect(shown(1500)).toEqual(["ally", "wild", "g", "final"]);
  });
  test("an award with no dates anywhere stays out", () => {
    expect(shownNow([main], { viewingMode: "voting" }, 1500)).toEqual([]);
  });
  test("other modes show them all", () => {
    expect(shown(50, "reviewing")).toEqual(["ally", "wild", "g", "final", "bonus"]);
  });
});

describe("rounds and what opens next", () => {
  test("rounds come from awards with dates, in order", () => {
    expect(roundsOf([group, wild, main, { id: "x", round: "G", opensAt: 280, closesAt: 410 }])).toEqual([
      { name: "W", opensAt: 100, closesAt: 200 },
      {
        name: "G",
        opensAt: 280,
        closesAt: 410,
        // Its awards' dates differ, so each is kept (the front page names the open one).
        windows: [
          { title: "x", opensAt: 280, closesAt: 410 },
          { title: "g", opensAt: 300, closesAt: 400 },
        ],
      },
    ]);
  });
  test("the next opening is a round's or the main vote's", () => {
    const rounds = roundsOf([wild, group]);
    expect(nextOpening(site, rounds, 50)).toEqual({ at: 100, name: "W" });
    expect(nextOpening(site, rounds, 250)).toEqual({ at: 300, name: "G" });
    expect(nextOpening(site, rounds, 500)).toEqual({ at: 1000, name: null });
    expect(nextOpening(site, rounds, 1500)).toBeNull();
  });
});

describe("a round with an award a day (DGGer's groups, 2026-12-18)", () => {
  const day = (i: number, title: string) => ({ id: `g${i}`, title, round: "G", opensAt: 1000 + i * 100, closesAt: 1099 + i * 100, nominees: 11 });
  const groups = [day(0, "Group A"), day(1, "Group B"), day(2, "Group C")];
  const site2 = { viewingMode: "voting", startTime: "5000", endTime: "6000" };
  test("one group open at a time, and the others shut out", () => {
    expect(votableNow([...groups, main], site2, 1050).map((a) => a.id)).toEqual(["g0"]);
    expect(votableNow([...groups, main], site2, 1150).map((a) => a.id)).toEqual(["g1"]);
  });
  test("the round carries each group's dates; the front page names the open one and its close", () => {
    const [r] = roundsOf(groups);
    expect(r).toMatchObject({ name: "G", opensAt: 1000, closesAt: 1299 });
    expect(r!.windows!.map((w) => w.title)).toEqual(["Group A", "Group B", "Group C"]);
    expect(openPart(r!, 1150)).toEqual({ name: "Group B", closesAt: 1199 });
  });
  test("the next group to open, until the last", () => {
    const { windows } = roundsOf(groups)[0]!;
    expect(nextPart(windows, 1050)?.title).toBe("Group B");
    expect(nextPart(windows, 1250)).toBeUndefined();
    expect(nextPart(undefined, 0)).toBeUndefined();
  });
  test("a gap between groups isn't open, and counts down to the next group", () => {
    const gappy = [day(0, "Group A"), { ...day(2, "Group C") }];
    const rounds = roundsOf(gappy);
    expect(roundNow(rounds, 1150)).toBeUndefined();
    expect(nextOpening(site2, rounds, 1150)).toEqual({ at: 1200, name: "Group C" });
  });
  test("a round whose awards share dates has no windows, as before", () => {
    const same = groups.map((g) => ({ ...g, opensAt: 1000, closesAt: 1299 }));
    expect(roundsOf(same)[0]!.windows).toBeUndefined();
    expect(openPart(roundsOf(same)[0]!, 1050)).toEqual({ name: "G", closesAt: 1299 });
  });
});

describe("notOverYet: whose nominees are told about their card", () => {
  const day = (i: number) => ({ id: `g${i}`, round: "G", opensAt: 300 + i * 100, closesAt: 399 + i * 100, nominees: 12 });
  const all = [wild, day(0), day(1), main, { ...main, id: "bonus", showcase: true }];
  const left = (now: number, mode = "voting") => notOverYet(all, { ...site, viewingMode: mode }, now).map((a) => a.id);
  test("before and during their vote, not after", () => {
    expect(left(50)).toEqual(["wild", "g0", "g1", "ally"]);
    expect(left(350)).toEqual(["g0", "g1", "ally"]);
    expect(left(450)).toEqual(["g1", "ally"]);
    expect(left(1500)).toEqual(["ally"]);
    expect(left(2500)).toEqual([]);
  });
  test("only in voting mode", () => {
    expect(left(350, "locked")).toEqual([]);
    expect(left(350, "reviewing")).toEqual([]);
  });
});

describe("votingSteps: the front page's plan", () => {
  const rounds = [
    { name: "DGGer wildcards", opensAt: 100, closesAt: 199 },
    { name: "DGGer group stage", opensAt: 300, closesAt: 499, windows: [{ title: "DGGer Group A", opensAt: 300, closesAt: 399 }] },
  ];
  const states = (now: number, mode = "voting") => votingSteps({ ...site, viewingMode: mode }, rounds, now).map((s) => `${s.kind} ${s.state}`);
  test("where we are, through the year", () => {
    expect(states(50)).toEqual(["wildcards next", "groups later", "main later"]);
    expect(states(150)).toEqual(["wildcards now", "groups next", "main later"]);
    expect(states(250)).toEqual(["wildcards done", "groups next", "main later"]);
    expect(states(350)).toEqual(["wildcards done", "groups now", "main next"]);
    expect(states(1500)).toEqual(["wildcards done", "groups done", "main now"]);
  });
  test("nothing is open while the site is locked, and one vote needs no plan", () => {
    expect(states(150, "locked")).toEqual(["wildcards next", "groups later", "main later"]);
    expect(votingSteps(site, [], 150)).toEqual([]);
  });
});

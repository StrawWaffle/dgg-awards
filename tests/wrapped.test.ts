import { expect, test } from "bun:test";
import { askAround, wrappedApi, wrappedPage } from "@/lib/wrapped";

test("a link to the page, under the name it's at", () => {
  expect(wrappedPage("Alice")).toBe("https://wrapped.linkers.ooo/2026/Alice");
  expect(wrappedPage("_huff_")).toBe("https://wrapped.linkers.ooo/2026/ihuffduster");
  expect(wrappedApi("_Huff_")).toBe("https://wrapped.linkers.ooo/api/wrapped/2026/ihuffduster");
});

test("published is remembered, taken down is forgotten, no answer changes nothing", async () => {
  const pages = new Set(["gone", "slow"]);
  const asked: string[] = [];
  await askAround(["Alice", "alice", "Gone", "Slow", "Bob"], pages, async (n) => (asked.push(n), n === "alice" ? true : n === "slow" ? null : false));
  expect(asked).toEqual(["alice", "gone", "slow", "bob"]);
  expect([...pages].sort()).toEqual(["alice", "slow"]);
});

import { expect, test } from "bun:test";
import counts from "@/archive/dgger-2026.json";
import worn from "@/archive/dgger-flairs.json";
import { chatYear } from "@/server/dgger-chat";

test("all 60 of the groups' chatters are counted, found by name in any capitals", () => {
  expect(Object.keys(counts.people)).toHaveLength(60);
  expect(chatYear("pizza")).toEqual(chatYear("Pizza"));
  expect(chatYear("Shocky")?.emotes[0]).toEqual(["Cabge", 23651]);
  for (const name of Object.keys(counts.people)) expect(chatYear(name)!.emotes.length).toBeGreaterThan(0);
});
test("nobody else has numbers", () => {
  expect(chatYear("someone_else")).toBeNull();
  expect(chatYear("constructor")).toBeNull();
});
test("flairs come with their name and picture; none is an empty list", () => {
  expect(chatYear("SFB7")!.flairs.map((f) => f.label)).toEqual(["Blue Wave Supporter", "Contributor"]);
  expect(chatYear("cane")!.flairs).toEqual([]);
  for (const name of Object.keys(worn.people)) {
    expect(chatYear(name)).not.toBeNull();
    for (const f of chatYear(name)!.flairs) expect(f.image).toStartWith("https://r2cdn.destiny.gg/flairs/");
  }
});

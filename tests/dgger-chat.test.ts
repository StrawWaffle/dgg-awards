import { expect, test } from "bun:test";
import counts from "@/archive/dgger-2026.json";
import { chatYear } from "@/server/dgger-chat";

test("all 60 of the groups' chatters are counted, found by name in any capitals", () => {
  expect(Object.keys(counts.people)).toHaveLength(60);
  expect(chatYear("pizza")).toEqual(chatYear("Pizza"));
  expect(chatYear("Aristortle")?.wave).toEqual({ emote: "PepoTurtle", people: 203, day: "2026-11-03" });
  for (const name of Object.keys(counts.people)) expect(chatYear(name)!.emotes.length).toBeGreaterThan(0);
});
test("nobody else has numbers", () => {
  expect(chatYear("someone_else")).toBeNull();
  expect(chatYear("constructor")).toBeNull();
});

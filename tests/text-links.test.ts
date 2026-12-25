import { expect, test } from "bun:test";
import { splitLinks } from "@/lib/text-links";

const links = (s: string) => splitLinks(s).filter((p) => p.href).map((p) => p.href);

test("addresses in a bio become links, with or without https://", () => {
  expect(splitLinks("EU Chad. -> strawwaffle.dev")).toEqual([{ text: "EU Chad. -> " }, { text: "strawwaffle.dev", href: "https://strawwaffle.dev" }]);
  expect(links("see https://a.example.com/x?y=1, and www.twitch.tv/abc.")).toEqual(["https://a.example.com/x?y=1", "https://www.twitch.tv/abc"]);
  expect(links("(youtu.be/abc) https://en.wikipedia.org/wiki/A_(b)")).toEqual(["https://youtu.be/abc", "https://en.wikipedia.org/wiki/A_(b)"]);
});

test("share tracking goes, as in chat; the rest of an address stays", () => {
  expect(links("https://x.com/abc/status/123456?s=20")).toEqual(["https://x.com/abc/status/123456"]);
  expect(links("https://www.youtube.com/watch?v=abc&si=xyz&t=5 youtu.be/abc?si=x")).toEqual(["https://www.youtube.com/watch?v=abc&t=5", "https://youtu.be/abc"]);
});

test("a very long address is shown shortened, and leads to the whole of it", () => {
  const long = `https://example.com/${"a".repeat(100)}`;
  const [piece] = splitLinks(long);
  expect(piece!.href).toBe(long);
  expect(piece!.text.length).toBe(83);
});

test("anything else stays text, and nothing is lost", () => {
  for (const s of ["javascript:alert(1)", "file:///etc/passwd", "3.5 stars... ok.", "node.js", ""]) expect(links(s)).toEqual([]);
  for (const s of ["x strawwaffle.dev, y", "a https://b.com/c). d"]) expect(splitLinks(s).map((p) => p.text).join("")).toBe(s);
});

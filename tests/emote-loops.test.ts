import { expect, test } from "bun:test";
import { LOOP_ALL, PLAY_ONCE, loopSheet } from "@/lib/emoteLoops";

// Shaped like destiny.gg's emotes.css (r2cdn.destiny.gg/emotes/emotes.css, Dec 2026).
const SAMPLE = `
.emote.WEEWOO { background-image: url("a.png"); animation: WEEWOO-anim 1.5s 1; }
.emote.WEEWOO:hover { animation: WEEWOO-anim-hover 2s infinite; }
.msg-chat .emote.WEEWOO:hover { margin-top: -4px; }
/* a comment {with braces} */
.emote.AYAYA:hover::before, .emote.AYAYA:hover::after { animation: AYAYA-glow 1s infinite; }
.emote.GODSTINY:hover { animation: GODSTINY-anim-hover 25s infinite linear; }
.emote.PEPE:hover { cursor: pointer; }
@keyframes WEEWOO-anim-hover { 0% { transform: none; } 100% { transform: rotate(10deg); } }
`;

test("emote loops: each :hover animation applies without the hover", () => {
  const css = loopSheet(SAMPLE);
  expect(css).toContain("html .emote.WEEWOO.WEEWOO { animation: WEEWOO-anim-hover 2s infinite; }");
  expect(css).toContain("html .emote.AYAYA.AYAYA::before, html .emote.AYAYA.AYAYA::after { animation: AYAYA-glow 1s infinite; }");
});

test("emote loops: play-once emotes, chat-only rules, keyframes and rules without animation are left out", () => {
  const css = loopSheet(SAMPLE);
  expect(css).not.toContain("GODSTINY.GODSTINY");
  expect(css).not.toContain("margin-top");
  expect(css).not.toContain("PEPE.PEPE");
  expect(css).not.toContain("rotate");
  // Exactly the general rule and the two above.
  expect(css.trim().split("\n")).toHaveLength(3);
});

test("emote loops: everything else repeats, except the play-once list", () => {
  expect(loopSheet("").trim()).toBe(LOOP_ALL);
  for (const name of PLAY_ONCE) expect(LOOP_ALL).toContain(`:not(.${name})`);
  expect(LOOP_ALL).toContain("animation-iteration-count: infinite !important");
});

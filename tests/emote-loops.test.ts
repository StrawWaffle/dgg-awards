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
test("emote loops: a hover that only stops the emote isn't its loop", () => {
  const css = loopSheet(`.emote.SideEye { animation: SideEye-anim 2s steps(4) 3; } .emote.SideEye:hover { animation: none; }`);
  expect(css.trim()).toBe(LOOP_ALL);
});

test("emote loops: beside an endless animation, an intro still plays once", () => {
  const css = loopSheet(`.emote.KYSNOW:hover { animation: FLASH ease-out 1.5s infinite, LIGHTNING steps(43) 4.5s forwards infinite, INTRO .5s ease-out 1; }`);
  expect(css).toContain("html .emote.KYSNOW.KYSNOW.KYSNOW.KYSNOW { animation-iteration-count: infinite, infinite, 1 !important; }");
});

test("emote loops: animations that play in turn become one", () => {
  const css = loopSheet(`
@keyframes P-draw { 0% { width: 100px; background-position: -500px; } 100% { width: 100px; background-position: -3800px; } }
@keyframes P-pause { 0%, 100% { background-position: -3800px; } }
.emote.PARDNER { width: 3800px; }
.emote.PARDNER { width: 54px; animation: P-draw 1.5s steps(33) 1, P-pause .5s 1 1.5s; }
.emote.PARDNER:hover { animation: none; }`);
  expect(css).toContain("html .emote.PARDNER.PARDNER { animation: chain-PARDNER 2s infinite; }");
  expect(css).toContain("0.000% { width: 100px; background-position: -500px; animation-timing-function: steps(33); }");
  expect(css).toContain("74.990% { width: 100px; background-position: -3800px; animation-timing-function: step-end; }");
  // Back to its own width once the draw is over.
  expect(css).toContain("75.000% { width: 54px; background-position: -3800px; animation-timing-function: ease; }");
});

test("emote loops: animations that overlap, or repeat, are left as they are", () => {
  const frames = "@keyframes A { to { opacity: 0; } } @keyframes B { to { opacity: 1; } }";
  expect(loopSheet(`${frames} .emote.X { animation: A 2s 1, B 2s 1 1s; }`).trim()).toBe(LOOP_ALL);
  expect(loopSheet(`${frames} .emote.X { animation: A 1s 3, B 2s 1 3s; }`).trim()).toBe(LOOP_ALL);
});

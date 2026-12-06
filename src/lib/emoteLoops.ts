/**
 * Emotes loop for good on our pages (owner, 6 Dec 2026, after the "Anything
 * Else? club" overlay). destiny.gg's emotes.css plays many emotes a set number
 * of times, often once, and keeps an endless version for :hover (WEEWOO,
 * AYAYA, widepeepoHappy…). On our pages every emote uses its :hover animation
 * when it has one, and any other animation repeats without end, except these,
 * which play once as in chat (the club's list; GODSTINY's hover version is a
 * 25 s animation).
 */
export const PLAY_ONCE = ["GODSTINY", "CAUGHT", "GIGACHAD"];

const notOnce = PLAY_ONCE.map((n) => `:not(.${n})`).join("");

/** Every emote animation repeats, whatever its own count, except PLAY_ONCE. */
export const LOOP_ALL = `html .emote${notOnce}, html .emote${notOnce}::before, html .emote${notOnce}::after { animation-iteration-count: infinite !important; }`;

/**
 * The stylesheet that does it, from destiny.gg's emotes.css: each
 * `.emote.NAME:hover` rule (and its ::before/::after) applied without the
 * hover. The class is doubled and `html` added so these win over the sheet's
 * own rules for the emote, even ones written more specifically.
 */
export function loopSheet(css: string): string {
  const out = [LOOP_ALL];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, selectors, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!body!.includes("animation")) continue;
    const mine: string[] = [];
    for (const one of selectors!.split(",")) {
      const m = one.trim().match(/^\.emote\.([A-Za-z0-9_-]+):hover(::?(?:before|after))?$/);
      if (!m || PLAY_ONCE.includes(m[1]!)) continue;
      const pseudo = m[2] ? `::${m[2].replace(/^:+/, "")}` : "";
      mine.push(`html .emote.${m[1]}.${m[1]}${pseudo}`);
    }
    if (mine.length) out.push(`${mine.join(", ")} {${body!.trim() ? ` ${body!.trim().replace(/\s+/g, " ")} ` : ""}}`);
  }
  return `${out.join("\n")}\n`;
}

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

/** A comma list, split outside brackets: `steps(2, end) 1s, fade 2s`. */
const list = (value: string) => value.split(/,(?![^(]*\))/).map((part) => part.trim()).filter(Boolean);

function declarations(body: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of body.split(/;(?![^(]*\))/)) {
    const at = line.indexOf(":");
    if (at > 0) out.set(line.slice(0, at).trim().toLowerCase(), line.slice(at + 1).trim().replace(/\s+/g, " "));
  }
  return out;
}

const COUNT = /^(?:infinite|\d*\.?\d+)$/;
const words = (layer: string) => layer.match(/[^\s(]+(?:\([^)]*\))?/g) ?? [];
/** How often each animation of an `animation` shorthand runs. */
const counts = (animation: string) => list(animation).map((layer) => words(layer).find((w) => COUNT.test(w)) ?? "1");

/** Each @keyframes block's steps: where it is (0 to 1), and its declarations. */
function keyframes(css: string) {
  const out = new Map<string, { at: number; set: Map<string, string> }[]>();
  for (const [, name, body] of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
    const steps = [...body!.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, where, set]) =>
      where!.split(",").map((w) => ({
        at: w.trim() === "from" ? 0 : w.trim() === "to" ? 1 : parseFloat(w) / 100,
        set: declarations(set!),
      })),
    );
    out.set(name!, steps.sort((a, b) => a.at - b.at));
  }
  return out;
}

/**
 * An emote that plays several animations in turn, each once and started by a
 * delay (PARDNER draws, pauses, reloads), as one animation that can repeat.
 * Repeating them one by one runs them all at once. Null when it isn't one.
 */
function chain(name: string, own: Map<string, string>, frames: ReturnType<typeof keyframes>): string | null {
  const animation = own.get("animation") ?? "";
  const layers = list(animation).map((layer) => {
    const all = words(layer);
    const [duration = 0, delay = 0] = all.filter((w) => /^-?\d*\.?\d+m?s$/.test(w)).map((w) => parseFloat(w) / (w.endsWith("ms") ? 1000 : 1));
    return {
      steps: frames.get(all.find((w) => frames.has(w)) ?? ""),
      timing: all.find((w) => /^(?:steps|cubic-bezier)\(|^(?:linear|ease(?:-in)?(?:-out)?|step-(?:start|end))$/.test(w)) ?? "ease",
      start: delay,
      end: delay + duration,
    };
  });
  if (layers.length < 2 || counts(animation).some((n) => n !== "1")) return null;
  if (layers.some((l, i) => !l.steps?.length || l.end <= l.start || (i ? l.start < layers[i - 1]!.end - 0.001 : l.start < 0))) return null;

  const total = layers.at(-1)!.end;
  // Every step names every property, so none drifts between two parts; one a
  // part leaves alone goes back to the emote's own.
  const properties = new Set(layers.flatMap((l) => l.steps!.flatMap((s) => [...s.set.keys()])));
  properties.delete("animation-timing-function");
  const out: string[] = [];
  layers.forEach((l, i) => {
    const used = new Set(l.steps!.flatMap((s) => [...s.set.keys()]));
    l.steps!.forEach((s) => {
      // A part ends a hair before the next starts: two steps at one place would merge.
      const last = s.at === 1 && i < layers.length - 1;
      const where = ((l.start + (l.end - l.start) * s.at) / total) * 100 - (last ? 0.01 : 0);
      const set = [...properties].flatMap((p) => {
        const value = s.set.get(p) ?? (used.has(p) ? null : (own.get(p) ?? "unset"));
        return value === null ? [] : [`${p}: ${value};`];
      });
      const timing = s.at === 1 ? "step-end" : (s.set.get("animation-timing-function") ?? l.timing);
      out.push(`${where.toFixed(3)}% { ${set.join(" ")} animation-timing-function: ${timing}; }`);
    });
  });
  return `@keyframes chain-${name} { ${out.join(" ")} }\nhtml .emote.${name}.${name} { animation: chain-${name} ${+total.toFixed(3)}s infinite; }`;
}

/**
 * The stylesheet that does it, from destiny.gg's emotes.css: each
 * `.emote.NAME:hover` rule (and its ::before/::after) applied without the
 * hover. The class is doubled and `html` added so these win over the sheet's
 * own rules for the emote, even ones written more specifically.
 *
 * - A hover rule that only stops the emote (`animation: none`: PARDNER,
 *   PepoPunch, SideEye, YEEHAW) is left out, or the emote would stand still.
 * - One with an endless part keeps its own counts: KYSNOW's intro plays once
 *   beside its endless lightning, and repeating it slid the whole strip.
 * - Animations that play in turn become one (chain, above).
 */
export function loopSheet(css: string): string {
  const out = [LOOP_ALL];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const own = new Map<string, Map<string, string>>();
  const hovered = new Set<string>();
  for (const [, selectors, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const set = declarations(body!);
    const animation = set.get("animation");
    const mine: string[] = [];
    const counted: string[] = [];
    for (const one of selectors!.split(",")) {
      const m = one.trim().match(/^\.emote\.([A-Za-z0-9_-]+)(:hover)?(::?(?:before|after))?$/);
      if (!m || PLAY_ONCE.includes(m[1]!)) continue;
      const name = m[1]!;
      if (!m[2]) {
        if (!m[3]) own.set(name, new Map([...(own.get(name) ?? []), ...set]));
        continue;
      }
      if (!body!.includes("animation") || animation === "none") continue;
      const pseudo = m[3] ? `::${m[3].replace(/^:+/, "")}` : "";
      if (!pseudo) hovered.add(name);
      mine.push(`html .emote.${name}.${name}${pseudo}`);
      // Four times the class: LOOP_ALL's :not()s count as classes too.
      counted.push(`html .emote${`.${name}`.repeat(4)}${pseudo}`);
    }
    if (!mine.length) continue;
    out.push(`${mine.join(", ")} { ${body!.trim().replace(/\s+/g, " ")} }`);
    const runs = animation ? counts(animation) : [];
    if (runs.includes("infinite") && runs.some((n) => n !== "infinite")) {
      out.push(`${counted.join(", ")} { animation-iteration-count: ${runs.join(", ")} !important; }`);
    }
  }
  const frames = keyframes(clean);
  for (const [name, set] of own) {
    const joined = hovered.has(name) ? null : chain(name, set, frames);
    if (joined) out.push(joined);
  }
  return `${out.join("\n")}\n`;
}

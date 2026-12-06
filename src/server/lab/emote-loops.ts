import { LOOP_ALL, loopSheet } from "@/lib/emoteLoops";

const SOURCE = "https://r2cdn.destiny.gg/emotes/emotes.css";
const REFRESH_MS = 6 * 3600_000;
const RETRY_MS = 5 * 60_000;

/**
 * /api/emote-loops.css (src/lib/emoteLoops.ts): built from destiny.gg's
 * emotes.css, which pages can't read themselves (its CDN sends no CORS
 * header). Fetched at start and every 6 hours; until the first copy arrives,
 * or if it never does, the endless-repeat rule alone.
 */
let sheet = `${LOOP_ALL}\n`;
let started = false;

async function refresh() {
  try {
    const res = await fetch(SOURCE, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`emotes.css answered ${res.status}`);
    sheet = loopSheet(await res.text());
    setTimeout(refresh, REFRESH_MS);
  } catch (error) {
    console.warn("[emote-loops] couldn't fetch destiny.gg's emotes.css:", (error as Error).message);
    setTimeout(refresh, RETRY_MS);
  }
}

export function emoteLoopSheet(): string {
  if (!started) {
    started = true;
    refresh();
  }
  return sheet;
}

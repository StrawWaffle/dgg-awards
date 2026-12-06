/**
 * Whether a newer build is live than the one this page loaded. The server's
 * build comes from /api/version (src/server/version.ts); the first answer is
 * this page's own. Pages pick the update up at a moment that loses nothing:
 * the site on its next page change (Site.tsx), the big screen on its next
 * scene change once nothing is playing (src/lab/Stage.tsx).
 */
let loaded = "";
let latest = "";
let started = false;

export const pageVersion = () => loaded;
export const updateReady = () => !!loaded && !!latest && latest !== loaded;

async function check() {
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (!res.ok) return;
    const { version } = (await res.json()) as { version?: unknown };
    if (typeof version !== "string" || !version) return;
    if (!loaded) loaded = version;
    latest = version;
  } catch {
    // The server is restarting for a deploy; the next check finds out.
  }
}

/** Checks every minute, and when the tab comes back into view. */
export function watchVersion() {
  if (started) return;
  started = true;
  check();
  setInterval(check, 60_000);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
}

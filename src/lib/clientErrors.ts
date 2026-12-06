import { pageVersion } from "@/lib/version";

/** Reports from one page load at most; a looping error says enough in a few. */
const MAX = 6;

/**
 * Sends the page's uncaught errors to the server log (src/server/routes/client.ts),
 * so a problem only a visitor's browser shows (a blank big screen in OBS, say)
 * leaves a trace. The server adds the browser only when Settings → Privacy says so.
 */
export function reportClientErrors() {
  let sent = 0;
  const send = (kind: "error" | "rejection", message: string) => {
    if (sent++ >= MAX) return;
    const body = JSON.stringify({
      kind,
      message: message.slice(0, 1000),
      page: (location.pathname + location.search).slice(0, 300),
      version: pageVersion(),
      screen: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
    });
    try {
      const blob = new Blob([body], { type: "application/json" });
      if (!navigator.sendBeacon?.("/api/client-error", blob)) {
        fetch("/api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
      }
    } catch {}
  };
  // Firefox's stack leaves out the message, so it goes first either way.
  const text = (e: unknown) => {
    if (!(e instanceof Error)) return String(e);
    const head = `${e.name}: ${e.message}`;
    return e.stack?.startsWith(head) ? e.stack : `${head}
${e.stack ?? ""}`;
  };
  window.addEventListener("error", (e: ErrorEvent) => {
    // A picture or script that fails to load fires this too, without a message; those aren't page errors.
    if (!e.message && !e.error) return;
    send("error", e.error ? text(e.error) : `${e.message} @${e.filename}:${e.lineno}:${e.colno}`);
  });
  window.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => send("rejection", text(e.reason)));
}

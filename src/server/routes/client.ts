import { Hono } from "hono";
import { getConfig } from "@/lib/data/driver";
import { rejectInvalid, zValidator } from "@/server/middleware";
import { keepError } from "@/server/error-log";
import { clientError } from "@/server/schemas";
import { BUILD } from "@/server/version";
import { emoteLoopSheet } from "@/server/lab/emote-loops";

/** At most this many reports a minute from everyone together, so a broken page can't flood the log. */
const PER_MINUTE = 60;
let windowStart = 0;
let inWindow = 0;
let dropped = 0;

/** What open pages ask the server about themselves: the build, and their errors. */
export const clientRoutes = new Hono()
  // The build this server runs; open pages compare it with the one they loaded.
  .get("/api/version", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json({ version: BUILD }, 200);
  })

  // destiny.gg's emotes, looping for good on our pages (src/lib/emoteLoops.ts).
  .get("/api/emote-loops.css", (c) => {
    c.header("Content-Type", "text/css; charset=utf-8");
    c.header("Cache-Control", "public, max-age=600");
    return c.body(emoteLoopSheet(), 200);
  })

  // A page's uncaught error, from the visitor's browser (src/lib/clientErrors.ts),
  // written to the server log. No IP address, and the browser only when the
  // "recordAgent" setting is on (Settings → Privacy), as with votes. Also kept
  // in a file that outlives deploys (src/server/error-log.ts), without the browser.
  .post("/api/client-error", zValidator("json", clientError, rejectInvalid), async (c) => {
    const now = Date.now();
    if (now - windowStart > 60_000) {
      if (dropped) console.warn(`[client-error] ${dropped} more reports dropped (over ${PER_MINUTE} a minute)`);
      windowStart = now;
      inWindow = 0;
      dropped = 0;
    }
    if (++inWindow > PER_MINUTE) {
      dropped++;
      return c.body(null, 204);
    }
    const report = c.req.valid("json");
    const { recordAgent } = await getConfig();
    const agent = recordAgent === "on" ? c.req.header("User-Agent") ?? "" : undefined;
    console.warn(`[client-error] ${JSON.stringify({ ...report, server: BUILD, ...(agent !== undefined ? { agent } : {}) })}`);
    await keepError({ ...report, server: BUILD });
    return c.body(null, 204);
  });

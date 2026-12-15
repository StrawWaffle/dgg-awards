import { afterAll, expect, test } from "bun:test";

// Two stand-ins: the chat archive's relay (refusing at first, as it does when
// it has no chat) and destiny.gg chat. Each sends a message naming itself.
let refusing = true;
const serve = (name: string, refuse: () => boolean) =>
  Bun.serve({
    port: 0,
    fetch(req, server) {
      if (refuse()) return new Response("no chat from the collector just now", { status: 503 });
      return server.upgrade(req) ? undefined : new Response("upgrade", { status: 400 });
    },
    websocket: {
      open(ws) {
        const send = () => ws.send(`MSG ${JSON.stringify({ nick: `${name}Nick`, data: `hello from ${name}`, timestamp: Date.now(), features: [] })}`);
        send();
        const t = setInterval(send, 100);
        ws.data = t as never;
      },
      close(ws) {
        clearInterval(ws.data as never);
      },
      message() {},
    },
  });
const relay = serve("relay", () => refusing);
const direct = serve("direct", () => false);
process.env.ARCHIVE_CHAT_URL = `ws://localhost:${relay.port}/ws`;
process.env.ARCHIVE_CHAT_FALLBACK_URL = `ws://localhost:${direct.port}/ws`;
const { relayFor, CHAT_SOURCES } = await import("@/server/lab/chat-relay");
afterAll(() => {
  relay.stop(true);
  direct.stop(true);
});

const until = async (check: () => boolean, ms = 5000) => {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error("timed out");
    await Bun.sleep(25);
  }
};

test("chat relay: destiny.gg chat comes through the chat archive, and from destiny.gg when the archive refuses", async () => {
  expect(CHAT_SOURCES.dgg.label).toBe("destiny.gg chat (through the chat archive)");
  const seen: { source: string; speakers: string[] }[] = [];
  const stop = relayFor("dgg").subscribe((summary, status) => {
    if (status.connected) seen.push({ source: status.source, speakers: summary.speakers.map((s) => s.nick) });
  });
  // The relay refuses: destiny.gg's own socket takes over.
  await until(() => seen.some((s) => s.speakers.includes("directNick")));
  expect(seen.at(-1)?.source).toBe("destiny.gg chat");
  stop();
});

test("chat relay: with the archive answering, its frames are read", async () => {
  refusing = false;
  // A fresh relay for the source: the module keeps one per id, so reload it.
  const fresh = await import(`@/server/lab/chat-relay?fresh=${Date.now()}`);
  const seen: string[] = [];
  const stop = fresh.relayFor("dgg").subscribe((summary: { speakers: { nick: string }[] }, status: { source: string; connected: boolean }) => {
    if (status.connected) seen.push(`${status.source}: ${summary.speakers.map((s) => s.nick).join(",")}`);
  });
  await until(() => seen.some((s) => s.includes("relayNick")));
  expect(seen.find((s) => s.includes("relayNick"))).toStartWith("destiny.gg chat (through the chat archive)");
  stop();
});

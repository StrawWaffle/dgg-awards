// DGGer's automatic advance, end to end against a running app (slow: it
// waits for the server's once-a-minute check, about 4 minutes in all).
// Not part of the API tests: it needs an app with an empty database (not
// reseeded: 2025's DGGer sits under the final's id), and builds DGGer itself:
//   docker run --rm --network dgga-test -v "<repo>:/w" -w /w -e BASE_URL=http://<app>:3000 \
//     -e MOCK_URL=http://dgga-mock:8789 oven/bun:1.4 bun test ./tests/auto-advance.check.ts --timeout 600000
import { expect, test } from "bun:test";
import { DGGER } from "@/lib/dgger";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const MOCK = process.env.MOCK_URL ?? "http://localhost:8790";
type Jar = Map<string, string>;

async function req(path: string, init: RequestInit = {}, jar?: Jar) {
  const headers = new Headers(init.headers);
  if (jar?.size) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
  const res = await fetch(BASE + path, { ...init, headers, redirect: "manual" });
  if (jar) for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(";");
    const i = pair!.indexOf("=");
    jar.set(pair!.slice(0, i), pair!.slice(i + 1));
  }
  return res;
}
async function signIn(username: string): Promise<Jar> {
  const jar: Jar = new Map();
  const start = await req("/signin", {}, jar);
  const body = new URLSearchParams(new URL(start.headers.get("location")!).search);
  body.set("username", username);
  body.set("roles", "USER");
  const granted = await fetch(`${MOCK}/oauth/authorize`, { method: "POST", body, redirect: "manual" });
  const cb = new URL(granted.headers.get("location")!);
  await req(cb.pathname + cb.search, {}, jar);
  return jar;
}
const json = (method: string, body: unknown) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return { method: "POST", body: f };
};
const now = () => Math.floor(Date.now() / 1000);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("DGGer advances by itself, everyone tied through, once", async () => {
  const admin = await signIn("Tester");
  const ok = async (res: Response | Promise<Response>, want = [200, 302]) => {
    const r = await res;
    if (!want.includes(r.status)) throw new Error(`${r.url}: ${r.status} ${await r.text()}`);
    return r;
  };
  // Voting mode, the main vote a month out.
  await ok(req("/api/admin/settings", json("PATCH", { viewingMode: "voting", startTime: now() + 30 * 86400, endTime: now() + 40 * 86400 }), admin));

  const award = async (id: string, style: string, round: string | null, nominees: string[]) => {
    await ok(req("/api/admin/category", form({ category_id: id, category_title: id, category_description: "d", voting_style: style }), admin));
    if (round) await ok(req("/api/admin/category", json("PATCH", { id, round }), admin));
    for (const n of nominees) {
      await ok(req("/api/admin/nominee", form({ nominee_id: n, category_id: id, nominee_title: n, nominee_description: "d", url: "https://example.com" }), admin));
    }
  };
  const wild = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8"];
  await award(DGGER.wildcards, "points", "DGGer wildcards", wild);
  for (const g of DGGER.groups) await award(g, "ranked", "DGGer group stage", [1, 2, 3, 4].map((i) => `${g.slice(-1)}${i}`));
  await award(DGGER.final, "ranked", null, []);

  // The wildcards open, the groups later.
  await ok(req("/api/admin/round", json("PATCH", { name: "DGGer wildcards", opensAt: now() - 100, closesAt: now() + 600 }), admin));
  await ok(req("/api/admin/round", json("PATCH", { name: "DGGer group stage", opensAt: now() + 3600, closesAt: now() + 7200 }), admin));

  // w1–w4 clear, w5 and w6 level for 5th (equals share points).
  const voters = await Promise.all([1, 2, 3].map((i) => signIn(`Voter${i}`)));
  for (const v of voters) {
    await ok(req("/api/vote", json("POST", { category_id: DGGER.wildcards, places: [["w1"], ["w2"], ["w3"], ["w4"], ["w5", "w6"]] }), v), [200]);
  }
  // Close the wildcards, and wait for the server's check.
  await ok(req("/api/admin/round", json("PATCH", { name: "DGGer wildcards", opensAt: now() - 200, closesAt: now() - 1 }), admin));
  const inGroups = async () => {
    const all: any[] = await (await req("/api/admin/nominees", {}, admin)).json();
    return Object.fromEntries(DGGER.groups.map((g) => [g, all.find((c) => c.id === g).options.map((o: any) => o.id).filter((id: string) => id.startsWith("w"))]));
  };
  let groups: Record<string, string[]> = {};
  for (let i = 0; i < 80; i++) {
    groups = await inGroups();
    if (Object.values(groups).flat().length) break;
    await sleep(1000);
  }
  const went = Object.values(groups).flat().sort();
  expect(went).toEqual(["w1", "w2", "w3", "w4", "w5", "w6"]);
  expect(Object.values(groups).every((ids) => ids.length === 1 || ids.length === 2)).toBe(true);
  const history: any[] = await (await req("/api/admin/history?kind=import", {}, admin)).json();
  const entry = history.find((e) => /automatically, with everyone tied at the cut/.test(e.label));
  expect(entry?.name).toBe("Automatic");
  // Nothing internal in the public settings.
  expect(Object.keys(await (await req("/api/config")).json()).some((k) => k.startsWith("internal."))).toBe(false);

  // Undone by an admin: not done again.
  await ok(req(`/api/admin/history/${entry.id}/undo`, json("POST", { force: false }), admin), [200]);
  expect(Object.values(await inGroups()).flat()).toEqual([]);
  await sleep(70_000);
  expect(Object.values(await inGroups()).flat()).toEqual([]);

  // The groups, one a day: only the open one takes votes.
  const t = now();
  for (const [i, g] of DGGER.groups.entries()) {
    await ok(req("/api/admin/award-dates", json("PATCH", { id: g, opensAt: t - 100 + i * 1000, closesAt: t + 400 + i * 1000 }), admin), [200]);
  }
  const config = await (await req("/api/config")).json();
  expect(config.rounds.find((r: any) => r.name === "DGGer group stage").windows.length).toBe(5);
  const [a, b] = DGGER.groups as [string, string];
  expect((await req("/api/vote", json("POST", { category_id: b, ranking: ["b1"] }), voters[0])).status).toBe(403);
  // Each group voted while it's open (moved to now), then all closed.
  for (const [i, g] of DGGER.groups.entries()) {
    const x = g.slice(-1);
    await ok(req("/api/admin/award-dates", json("PATCH", { id: g, opensAt: now() - 100, closesAt: now() + 400 }), admin), [200]);
    // x1 first twice, x2 once: those two clear, x3 and x4 out.
    for (const [j, v] of voters.entries()) {
      const ranking = j === 2 ? [`${x}2`, `${x}1`, `${x}3`] : [`${x}1`, `${x}2`, `${x}3`];
      await ok(req("/api/vote", json("POST", { category_id: g, ranking }), v), [200]);
    }
    await ok(req("/api/admin/award-dates", json("PATCH", { id: g, opensAt: now() - 500 + i, closesAt: now() - 50 + i }), admin), [200]);
  }
  expect(a).toBeTruthy();
  let finalists: string[] = [];
  for (let i = 0; i < 80; i++) {
    const all: any[] = await (await req("/api/admin/nominees", {}, admin)).json();
    finalists = all.find((c) => c.id === DGGER.final).options.map((o: any) => o.id).sort();
    if (finalists.length) break;
    await sleep(1000);
  }
  expect(finalists).toEqual(["a1", "a2", "b1", "b2", "c1", "c2", "d1", "d2", "e1", "e2"]);
}, 600_000);

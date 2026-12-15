import { afterAll, beforeAll, expect, test } from "bun:test";
import { ArchiveError, getJob, jobResult, submitJob } from "@/server/archive-jobs";

// A stand-in for the chat archive's report service (dgg-archive reports/api.py).
const KEY = "k".repeat(32);
const seen: { method: string; path: string; auth: string | null; body: unknown }[] = [];
let server: ReturnType<typeof Bun.serve>;

const job = (status: string, extra = {}) => ({
  id: "abc123",
  kind: "clip-finder",
  year: 2026,
  params: { top: 30, emotes: null },
  caller: "awards",
  status,
  createdAt: "2026-12-15T10:00:00+00:00",
  startedAt: null,
  finishedAt: null,
  seconds: null,
  error: null,
  log: [],
  ...extra,
});

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = req.method === "POST" ? await req.json() : null;
      seen.push({ method: req.method, path: url.pathname, auth: req.headers.get("authorization"), body });
      if (req.headers.get("authorization") !== `Bearer ${KEY}`) return Response.json({ detail: "a valid API key is needed" }, { status: 401 });
      if (url.pathname === "/jobs" && (body as { year: number }).year === 2019)
        return Response.json({ detail: "no archive data for 2019" }, { status: 404 });
      if (url.pathname === "/jobs") return Response.json(job("queued", { ahead: 1 }), { status: 202 });
      if (url.pathname === "/jobs/abc123") return Response.json(job("running", { startedAt: "2026-12-15T10:00:05+00:00", seconds: 12.5, log: ["notices"] }));
      if (url.pathname === "/jobs/abc123/result") return Response.json({ year: 2026, spikes: [] });
      return Response.json({ detail: "no such job (finished jobs are kept for a while, then removed)" }, { status: 404 });
    },
  });
  process.env.ARCHIVE_JOBS_URL = `http://localhost:${server.port}/`;
  process.env.ARCHIVE_JOBS_KEY = KEY;
});
afterAll(() => server.stop(true));

test("archive jobs: submit sends the kind, year and key", async () => {
  const j = await submitJob("clip-finder", 2026);
  expect(j.status).toBe("queued");
  expect(j.ahead).toBe(1);
  expect(seen.at(-1)).toEqual({ method: "POST", path: "/jobs", auth: `Bearer ${KEY}`, body: { kind: "clip-finder", year: 2026, params: {} } });
});

test("archive jobs: state, result, and a job the archive dropped", async () => {
  const j = await getJob("abc123");
  expect(j?.status).toBe("running");
  expect(j?.log).toEqual(["notices"]);
  expect(await jobResult("abc123")).toEqual({ year: 2026, spikes: [] });
  expect(await getJob("gone")).toBeNull();
});

test("archive jobs: errors are worded for an admin", async () => {
  await expect(submitJob("year-review", 2019)).rejects.toThrow("The chat archive said: no archive data for 2019");
  process.env.ARCHIVE_JOBS_KEY = "wrong";
  await expect(getJob("abc123")).rejects.toThrow("refused this site's key");
  delete process.env.ARCHIVE_JOBS_KEY;
  await expect(getJob("abc123")).rejects.toBeInstanceOf(ArchiveError);
  process.env.ARCHIVE_JOBS_KEY = KEY;
  process.env.ARCHIVE_JOBS_URL = "http://localhost:1";
  await expect(getJob("abc123")).rejects.toThrow("didn't answer");
  process.env.ARCHIVE_JOBS_URL = `http://localhost:${server.port}`;
});

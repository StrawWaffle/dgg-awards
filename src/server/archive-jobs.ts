// Reports from StrawWaffle's chat archive (dgg-archive, its report service's
// jobs). The archive runs one job at a time and keeps each result; asking for
// the same report again returns the same job until the archive's data for that
// year changes. On the server the archive is on the Docker network
// dgg-archive-chat as http://dgg-archive-reports:8000; ARCHIVE_JOBS_KEY is this
// site's key there.
import { z } from "zod";

export type JobKind = "clip-finder" | "year-review";

const job = z.object({
  id: z.string(),
  kind: z.string(),
  year: z.number(),
  status: z.enum(["queued", "running", "done", "failed"]),
  createdAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  seconds: z.number().nullable(),
  error: z.string().nullable(),
  log: z.array(z.string()),
  ahead: z.number().optional(),
});
export type ArchiveJob = z.infer<typeof job>;

/** A problem talking to the archive, worded for an admin. */
export class ArchiveError extends Error {}

const base = () => (process.env.ARCHIVE_JOBS_URL || "http://dgg-archive-reports:8000").replace(/\/$/, "");

async function call(path: string, init: RequestInit = {}, timeout = 20_000) {
  const key = process.env.ARCHIVE_JOBS_KEY;
  if (!key) throw new ArchiveError("This site has no key for the chat archive (ARCHIVE_JOBS_KEY).");
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new ArchiveError("The chat archive didn't answer. Try again in a minute.");
  }
  if (!res.ok) {
    let detail = "";
    try {
      detail = ((await res.json()) as { detail?: string }).detail ?? "";
    } catch {}
    if (res.status === 401) throw new ArchiveError("The chat archive refused this site's key.");
    throw new ArchiveError(`The chat archive said: ${detail || `HTTP ${res.status}`}`);
  }
  return res;
}

/** Ask for a report. Returns the job, which may be finished already. */
export async function submitJob(kind: JobKind, year: number, params: Record<string, unknown> = {}) {
  const res = await call("/jobs", { method: "POST", body: JSON.stringify({ kind, year, params }) });
  return job.parse(await res.json());
}

/** A job's state, or null when the archive no longer has it. */
export async function getJob(id: string) {
  try {
    return job.parse(await (await call(`/jobs/${encodeURIComponent(id)}`)).json());
  } catch (e) {
    if (e instanceof ArchiveError && e.message.includes("no such job")) return null;
    throw e;
  }
}

/** A finished job's result. */
export async function jobResult(id: string): Promise<unknown> {
  return (await call(`/jobs/${encodeURIComponent(id)}/result`, {}, 120_000)).json();
}

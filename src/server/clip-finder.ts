// Clip candidates from the year's chat, for the admins' Clip finder tab. Built
// by dgg-archive's `tools/clip-finder`: as a job on the chat archive (the
// "Build from the chat archive" button), or by hand and uploaded as clips.json.
//
// Each upload is kept as a page of its own ("clips-2026@<built>"), and the page
// "clips-2026" only says which one is current. The history records that small
// pointer, so it stays light (an upload is about 1.5 MB) and undo goes back to
// the previous upload.
import { getPage, setPage } from "@/lib/data/driver";
import { getJob, jobResult, submitJob } from "@/server/archive-jobs";
import { type ClipFinderDoc, clipFinderDoc } from "@/server/schemas";

export const clipFinderKey = (year: number) => `clips-${year}`;

/** The current upload for a year, or null. */
export async function getClipFinder(year: number) {
  const pointer = await getPage(clipFinderKey(year));
  const current = typeof pointer?.current === "string" ? pointer.current : null;
  return current ? ((await getPage(current)) as ClipFinderDoc | undefined) ?? null : null;
}

/** Store an upload and make it current. Returns the pointer before and after, for the history. */
export async function saveClipFinder(doc: ClipFinderDoc) {
  const key = `${clipFinderKey(doc.year)}@${doc.built}`;
  await setPage(key, doc);
  const before = (await getPage(clipFinderKey(doc.year))) ?? { current: null };
  const after = { current: key };
  await setPage(clipFinderKey(doc.year), after);
  return { before, after };
}

// ---- Building it from the chat archive (dgg-archive's clip-finder job) ----
// "clips-<year>-build" remembers the job an admin asked for. Whoever looks at
// the tab after it finishes loads the result, the same as an upload, so it
// arrives even if the admin who asked closed the page.

export const clipBuildKey = (year: number) => `clips-${year}-build`;

type BuildPointer = { id: string; loaded?: boolean; error?: string };

/** Ask the archive for a new clips.json for the year. */
export async function startClipBuild(year: number) {
  const job = await submitJob("clip-finder", year);
  const before = (await getPage(clipBuildKey(year))) as BuildPointer | undefined;
  // The same job as last time (nothing new in the archive): keep its state, so a finished one isn't loaded twice.
  if (before?.id !== job.id) await setPage(clipBuildKey(year), { id: job.id });
  return job;
}

const loading = new Map<number, Promise<unknown>>();

/**
 * The year's build: the job's state, and once it's done its result loaded as
 * the current clips.json. `onLoad` records it in the history. Null if no build
 * was asked for.
 */
export async function clipBuild(year: number, onLoad: (saved: Awaited<ReturnType<typeof saveClipFinder>>) => Promise<void>) {
  const pointer = (await getPage(clipBuildKey(year))) as BuildPointer | undefined;
  if (!pointer?.id) return null;
  const job = await getJob(pointer.id);
  if (!job) return { job: null, loaded: !!pointer.loaded, error: pointer.error ?? null };
  if (job.status === "done" && !pointer.loaded && !pointer.error) {
    // One load at a time per year, so two admins polling don't load it twice.
    const running = loading.get(year);
    if (running) await running;
    else {
      const p = (async () => {
        const again = (await getPage(clipBuildKey(year))) as BuildPointer | undefined;
        if (again?.id !== pointer.id || again.loaded || again.error) return;
        const parsed = clipFinderDoc.safeParse(await jobResult(job.id));
        if (!parsed.success || parsed.data.year !== year) {
          await setPage(clipBuildKey(year), { id: pointer.id, error: "The archive's clips.json didn't have the expected shape." });
          return;
        }
        await onLoad(await saveClipFinder(parsed.data));
        await setPage(clipBuildKey(year), { id: pointer.id, loaded: true });
      })();
      loading.set(year, p);
      try {
        await p;
      } finally {
        loading.delete(year);
      }
    }
  }
  const now = (await getPage(clipBuildKey(year))) as BuildPointer | undefined;
  return { job, loaded: !!now?.loaded && now.id === job.id, error: now?.id === job.id ? (now.error ?? null) : null };
}

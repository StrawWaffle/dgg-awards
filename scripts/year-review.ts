// The year-in-review report (the input of scripts/build-chat-review.py), from
// the chat archive's year-review job. Run it where ARCHIVE_JOBS_KEY is set and
// the archive is reachable, i.e. in the app container on the server:
//
//   docker exec dgg-awards-app-1 bun scripts/year-review.ts 2026 > yir-2026.json
//
// A full year takes a few minutes the first time; after that the archive
// returns the stored result until its data for the year changes.
import { getJob, jobResult, submitJob } from "@/server/archive-jobs";

const year = Number(process.argv[2]);
if (!Number.isInteger(year)) {
  console.error("usage: bun scripts/year-review.ts <year>");
  process.exit(1);
}
let job = await submitJob("year-review", year);
let said = "";
while (job.status === "queued" || job.status === "running") {
  const line = job.status === "queued" ? `queued, ${job.ahead ?? 0} ahead` : `running ${Math.round(job.seconds ?? 0)} s: ${job.log.at(-1) ?? ""}`;
  if (line !== said) console.error((said = line));
  await Bun.sleep(5000);
  job = (await getJob(job.id)) ?? job;
}
if (job.status === "failed") {
  console.error(`failed: ${job.error}`);
  process.exit(1);
}
process.stdout.write(JSON.stringify(await jobResult(job.id), null, 1));
console.error(`done (job ${job.id})`);

// Visitors' page errors, kept beside the database: the container log is lost
// with every deploy. One JSON line each, no names, IP addresses or browsers.
import { appendFile, mkdir, rename, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

export const ERROR_LOG = join(dirname(process.env.DB_FILE_NAME ?? "./sqlite.db"), "logs", "client-errors.jsonl");
/** Past this, the file becomes ".1" (replacing the last one) and a new one starts. */
const MAX_BYTES = 2_000_000;

let last: Promise<void> = Promise.resolve();

/** Adds a line, one write at a time. Never throws: a full disk mustn't break the page's report. */
export function keepError(entry: object, file = ERROR_LOG, maxBytes = MAX_BYTES): Promise<void> {
  const line = `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`;
  last = last.then(async () => {
    try {
      await mkdir(dirname(file), { recursive: true });
      const size = await stat(file).then((s) => s.size, () => 0);
      if (size > 0 && size + Buffer.byteLength(line) > maxBytes) await rename(file, `${file}.1`);
      await appendFile(file, line);
    } catch (error) {
      console.error("client-errors file:", (error as Error).message);
    }
  });
  return last;
}

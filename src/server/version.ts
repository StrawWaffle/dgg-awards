import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dir, "..", "..");

/**
 * The build open pages are running, so they can tell when a new one is live
 * (src/lib/version.ts). Bun bundles the pages from `src` at startup, so a hash
 * of `src` and the lockfile changes exactly when the code does, and stays the
 * same across restarts of the same code.
 */
function hashBuild(): string {
  const hash = createHash("sha1");
  const files = readdirSync(join(root, "src"), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .sort();
  for (const file of [...files, join(root, "bun.lock")]) {
    hash.update(relative(root, file).replaceAll("\\", "/"));
    hash.update("\0");
    try {
      hash.update(readFileSync(file));
    } catch {}
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 12);
}

export const BUILD = hashBuild();

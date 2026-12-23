// Which chatters have published their DGG Wrapped (wrapped.linkers.ooo, by
// Pizza), so their cards can link to it (StrawWaffle, 2026-12-23). A page is
// there only once its owner publishes it, and can take ten seconds to answer,
// so nobody waits on it: the server asks about DGGer's nominees one at a time
// in the background, every few hours, and remembers the answers.
import { getCategoryNominees, getInternal, setInternal } from "@/lib/data/driver";
import { DGGER } from "@/lib/dgger";
import { askAround, wrappedApi, wrappedPage } from "@/lib/wrapped";
import { DGG_NAME, chatterName } from "@/server/dgg-profile";

const EVERY_MS = 6 * 3600_000;
const TIMEOUT_MS = 20_000;

/** Lower-case names with a page. Kept in the database too, so a restart doesn't forget. */
let published = new Set<string>();

/** The chatter's Wrapped, if they've published one. */
export const wrappedUrl = (name: string) => (published.has(name.toLowerCase()) ? wrappedPage(name) : null);

/** Is there a page? Null when it can't be told right now. */
async function hasPage(name: string): Promise<boolean | null> {
  try {
    const res = await fetch(wrappedApi(name), { headers: { "User-Agent": "dgg-awards" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    await res.body?.cancel();
    return res.status === 200 ? true : res.status === 404 ? false : null;
  } catch {
    return null;
  }
}

async function check() {
  const names: string[] = [];
  for (const id of [DGGER.wildcards, ...DGGER.groups, DGGER.final]) {
    for (const o of await getCategoryNominees(id)) {
      const name = chatterName(o.title);
      if (DGG_NAME.test(name)) names.push(name);
    }
  }
  await askAround(names, published, hasPage, 500);
  await setInternal("wrapped", JSON.stringify([...published]));
  if (names.length) console.log(`DGG Wrapped: ${published.size} chatters have a page.`);
}

export async function startWrapped() {
  try {
    published = new Set(JSON.parse((await getInternal("wrapped")) ?? "[]") as string[]);
  } catch {}
  const run = () => check().catch((error) => console.error("Checking Wrapped pages failed:", error));
  setTimeout(run, 10_000);
  setInterval(run, EVERY_MS);
}

// Links to DGG Wrapped (wrapped.linkers.ooo): who has a page, and where.
// Asking and remembering is the server's (src/server/wrapped.ts).
const ORIGIN = "https://wrapped.linkers.ooo";
const YEAR = 2026;
/** Renamed since: their page is still under the old name. */
const RENAMED: Record<string, string> = { _huff_: "ihuffduster" };
const pageName = (name: string) => encodeURIComponent(RENAMED[name.toLowerCase()] ?? name);

export const wrappedPage = (name: string) => `${ORIGIN}/${YEAR}/${pageName(name)}`;
export const wrappedApi = (name: string) => `${ORIGIN}/api/wrapped/${YEAR}/${pageName(name)}`;

/** Ask about each name once, in turn. An unclear answer (null) leaves what was known. */
export async function askAround(names: Iterable<string>, published: Set<string>, ask: (name: string) => Promise<boolean | null>, pause = 0) {
  for (const name of new Set([...names].map((n) => n.toLowerCase()))) {
    const has = await ask(name);
    if (has === true) published.add(name);
    else if (has === false) published.delete(name);
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
}

// Adding to the community recap (src/lib/recap.ts) from just a link: the
// site says what it is (oEmbed), and a YouTube video brings its picture.
// Only the fixed addresses in oembedFor and YouTube's pictures are fetched,
// so a pasted link can't make the server call anything else.
import { getCategory, getCategoryNominees, insertCategory, insertNominee, updateCategory } from "@/lib/data/driver";
import { slugify, uniqueId } from "@/lib/ids";
import { type OEmbed, RECAP, oembedFor, recapEntry, youtubeId } from "@/lib/recap";
import { thumbnailFromUpload } from "@/server/clips";
import { type Actor, recordCategoryCreate, recordNomineeCreate } from "@/server/history";

const TIMEOUT_MS = 6000;

async function ask(url: string): Promise<OEmbed | null> {
  const from = oembedFor(url);
  if (!from) return null;
  try {
    const res = await fetch(from, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "dgg-awards" } });
    return res.ok ? ((await res.json()) as OEmbed) : null;
  } catch {
    return null;
  }
}

/** The recap's award, made the first time something is added. */
async function ensureRecap(actor: Actor) {
  if (await getCategory(RECAP)) return;
  await insertCategory({ id: RECAP, title: "Community recap", description: "What the community posted this year.", votingStyle: "single" });
  await updateCategory({ id: RECAP, showcase: true, askDates: false });
  await recordCategoryCreate(actor, RECAP);
}

/** `known`: whether the site told us what the link is; if not, the title is a guess to fix. */
export async function addToRecap(url: string, actor: Actor): Promise<{ id: string; known: boolean }> {
  const data = await ask(url);
  const entry = recapEntry(url, data);
  await ensureRecap(actor);
  const id = uniqueId(slugify(entry.title), new Set((await getCategoryNominees(RECAP)).map((o) => o.id)));
  await insertNominee({ id, categoryId: RECAP, title: entry.title, description: entry.description, url, imageId: null, videoId: null, renderType: "default" });
  const video = youtubeId(url);
  if (video) {
    try {
      // The full picture, which older videos lack; else the small one. (hqdefault has black bars.)
      const get = (size: string) => fetch(`https://i.ytimg.com/vi/${video}/${size}.jpg`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      let picture = await get("maxresdefault");
      if (!picture.ok) picture = await get("mqdefault");
      if (picture.ok) await thumbnailFromUpload(RECAP, id, new File([await picture.arrayBuffer()], "picture.jpg", { type: "image/jpeg" }));
    } catch (error) {
      console.warn("No picture for the recap's video:", error instanceof Error ? error.message : error);
    }
  }
  await recordNomineeCreate(actor, RECAP, id);
  return { id, known: data !== null };
}

// Reads a public destiny.gg profile ("membership card", destiny.gg/u/<name>)
// for chatter nominees. There's no API, so this parses the page by its
// id-card__* class names; if destiny.gg redesigns the card, parsing fails
// cleanly (null fields) instead of breaking the site.
//
// Only what a nominee card needs is kept: name, photo, sub tier, team, member
// since, bio and the hand-drawn signature. Nationality, gender and age are on
// the page too and deliberately not read.

import { mkdir, rename } from "node:fs/promises";
import { dirname, join } from "node:path";

export type DggProfile = {
  name: string;
  url: string;
  /** One of DGG's preset photos, on their CDN. */
  photoUrl: string | null;
  tier: string | null;
  team: string | null;
  /** As shown, e.g. "November 10, 2020". */
  memberSince: string | null;
  bio: string | null;
  /** The signature rebuilt as a standalone SVG from its stroke paths only. */
  signatureSvg: string | null;
};

export const DGG_NAME = /^[A-Za-z0-9_]{1,30}$/;

export function profileUrl(name: string, origin = "https://www.destiny.gg") {
  return `${origin}/u/${encodeURIComponent(name)}`;
}

/** Fetch and parse a profile. null when the user doesn't exist. */
export async function fetchDggProfile(
  name: string,
  origin = "https://www.destiny.gg",
): Promise<DggProfile | null> {
  if (!DGG_NAME.test(name)) return null;
  const url = profileUrl(name, origin);
  const res = await fetch(url, { headers: { "User-Agent": "dgg-awards" }, signal: AbortSignal.timeout(15_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`destiny.gg answered ${res.status} for ${url}`);
  return parseDggProfile(await res.text(), url);
}

/** A chatter nominee's destiny.gg name: its title without the list number ("12. Pizza" → "Pizza"). */
export const chatterName = (title: string) => title.replace(/^\d+\.\s*/, "").trim();

type Kept = { at: number; profile: DggProfile };
/** By lower-case name. Saved beside the database, so a restart, a deploy or destiny.gg being down doesn't empty the cards. */
const kept = new Map<string, Kept>();
/** Being fetched for the first time: everyone asking meanwhile waits for the one answer. */
const fetching = new Map<string, Promise<DggProfile | null>>();
const CACHE_MS = 6 * 3600_000;
const RETRY_MS = 5 * 60_000;
export const PROFILES_FILE = join(dirname(process.env.DB_FILE_NAME ?? "./sqlite.db"), "cache", "dgg-profiles.json");

/** Read the saved profiles, at startup. A missing or broken file means starting empty. */
export async function loadProfiles(file = PROFILES_FILE) {
  try {
    const saved = (await Bun.file(file).json()) as Record<string, Kept>;
    for (const [key, k] of Object.entries(saved)) if (k?.profile?.name && Number.isFinite(k.at) && !kept.has(key)) kept.set(key, k);
  } catch {}
  return kept.size;
}

let saving: Promise<void> = Promise.resolve();
/** Written to a second file first, then swapped in, so a stop halfway can't leave half a file. */
export function saveProfiles(file = PROFILES_FILE) {
  saving = saving.then(async () => {
    try {
      await mkdir(dirname(file), { recursive: true });
      await Bun.write(`${file}.new`, JSON.stringify(Object.fromEntries(kept)));
      await rename(`${file}.new`, file);
    } catch (error) {
      console.error("Saving profiles:", (error as Error).message);
    }
  });
  return saving;
}

let timer: ReturnType<typeof setTimeout> | undefined;
function keep(name: string, profile: DggProfile) {
  kept.set(name.toLowerCase(), { at: Date.now(), profile });
  // Many come in at once: one write for them all.
  timer ??= setTimeout(() => {
    timer = undefined;
    void saveProfiles();
  }, 2000);
}

/**
 * `fetchDggProfile`, kept: voters all see the same cards, so destiny.gg is
 * asked once per chatter, not once per voter. After six hours the kept one is
 * still given at once, while a new one is fetched for the next to ask; if
 * that fails or finds nothing, the kept one stays.
 */
export function cachedDggProfile(name: string, load = fetchDggProfile): Promise<DggProfile | null> {
  const key = name.toLowerCase();
  const hit = kept.get(key);
  if (hit) {
    if (Date.now() - hit.at >= CACHE_MS) {
      hit.at = Date.now() - CACHE_MS + RETRY_MS;
      refreshDggProfile(name, load).catch((error) => console.error("destiny.gg profile:", (error as Error).message));
    }
    return Promise.resolve(hit.profile);
  }
  const already = fetching.get(key);
  if (already) return already;
  const first = refreshDggProfile(name, load).finally(() => fetching.delete(key));
  fetching.set(key, first);
  return first;
}

/** The kept profile, without asking destiny.gg; null when there's none. */
export const keptProfile = (name: string) => kept.get(name.toLowerCase())?.profile ?? null;

/** Ask destiny.gg now. Only a profile that came through replaces the kept one. */
export async function refreshDggProfile(name: string, load = fetchDggProfile): Promise<DggProfile | null> {
  const profile = await load(name);
  if (profile) keep(name, profile);
  return profile;
}

/**
 * Keep every chatter's profile at hand before voters ask: `names` one at a
 * time, now and every hour, asking destiny.gg only for those due.
 */
export async function startProfiles(names: () => Promise<string[]>) {
  const n = await loadProfiles();
  if (n) console.log(`destiny.gg profiles: ${n} kept from before.`);
  const run = async () => {
    try {
      for (const name of await names()) {
        if (!DGG_NAME.test(name) || Date.now() - (kept.get(name.toLowerCase())?.at ?? 0) < CACHE_MS) continue;
        await refreshDggProfile(name).catch((error) => console.error("destiny.gg profile:", (error as Error).message));
        await Bun.sleep(500);
      }
    } catch (error) {
      console.error("Keeping profiles:", error);
    }
  };
  setTimeout(run, 5000);
  setInterval(run, 3600_000);
}

/** Parse the profile page HTML. Exported for tests. */
export async function parseDggProfile(html: string, url: string): Promise<DggProfile | null> {
  const text: Record<string, string> = {};
  let photoUrl: string | null = null;
  const collect = (key: string) => ({
    text(chunk: { text: string }) {
      text[key] = (text[key] ?? "") + chunk.text;
    },
  });

  await new HTMLRewriter()
    .on("img.id-card__photo", {
      element(el) {
        photoUrl ??= el.getAttribute("src");
      },
    })
    .on(".id-card__name", collect("name"))
    .on(".id-card__tier .badge__text", collect("tier"))
    .on(".id-card__team .badge__text", collect("team"))
    .on(".id-card__since", collect("since"))
    .on(".id-card__bio-text", collect("bio"))
    .transform(new Response(html))
    .text();

  const clean = (s: string | undefined) => {
    const v = s?.replace(/\s+/g, " ").trim();
    return v ? decodeEntities(v) : null;
  };
  const name = clean(text.name);
  if (!name) return null; // not a profile page (or the layout changed)

  return {
    name,
    url,
    photoUrl: photoUrl && /^https:\/\/cdn\.destiny\.gg\//.test(photoUrl) ? photoUrl : null,
    tier: clean(text.tier),
    team: clean(text.team),
    memberSince: clean(text.since)?.replace(/^Member since\s*/i, "") ?? null,
    bio: clean(text.bio),
    signatureSvg: rebuildSignature(html),
  };
}

function decodeEntities(s: string) {
  return s
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * The signature SVG comes from another site, and SVG can carry scripts, so
 * nothing of it is copied as-is: only the viewBox numbers and the path data
 * (checked to be plain path commands) go into a new SVG of our own.
 */
export function rebuildSignature(html: string): string | null {
  const svg = html.match(/<svg[^>]*class="id-card__signature-image"[^>]*>([\s\S]*?)<\/svg>/);
  if (!svg) return null;
  const viewBox = svg[0].match(/viewBox="(\d+(?:\.\d+)? \d+(?:\.\d+)? \d+(?:\.\d+)? \d+(?:\.\d+)?)"/)?.[1];
  const paths = [...svg[1]!.matchAll(/<path\b[^>]*\bd="([^"]*)"/g)]
    .map((m) => m[1]!)
    .filter((d) => /^[MLHVCSQTAZmlhvcsqtaz0-9 .,eE-]+$/.test(d));
  if (!viewBox || paths.length === 0) return null;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none" ` +
    `stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">` +
    paths.map((d) => `<path d="${d}" vector-effect="non-scaling-stroke"/>`).join("") +
    `</svg>`
  );
}

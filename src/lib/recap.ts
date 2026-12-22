// The community recap (rinlux, 2026-12-21): the year's Reddit posts, YouTube
// videos and tweets, picked by hand in Admin → Recap and shown one by one on
// the big screen before Bonus memes. It's an award that is never voted on (a
// showcase) with this id, so its entries are nominees: clips, pictures, the
// drag order, history and backups all work on them as on any other.
import { type LinkType, classifyLink } from "@/lib/links";

export const RECAP = "community_recap";
export const isRecap = (award: { id: string }) => award.id === RECAP;

/** The part of a site's oEmbed answer we read. */
export type OEmbed = { title?: unknown; author_name?: unknown; html?: unknown };

/** Where to ask about a link: the site's own oEmbed address, never the link itself. Null if it has none. */
export function oembedFor(raw: string): string | null {
  const q = encodeURIComponent(raw);
  switch (classifyLink(raw).type) {
    case "youtube-video":
      return `https://www.youtube.com/oembed?format=json&url=${q}`;
    case "reddit-post":
      return `https://www.reddit.com/oembed?url=${q}`;
    case "x-post":
      return `https://publish.x.com/oembed?omit_script=1&dnt=1&url=${q}`;
    default:
      return null;
  }
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—" };
/** Plain text from a bit of HTML. */
export const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) => {
      const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
      if (code !== null) return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
      return ENTITIES[name.toLowerCase()] ?? all;
    })
    .trim();

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

const FALLBACK: Partial<Record<LinkType, string>> = {
  "reddit-post": "Reddit post",
  "x-post": "Post on X",
  "youtube-video": "YouTube video",
};

/**
 * What an entry starts with: a title, and a line under it. From the site's
 * answer when there is one; else from the address (a Reddit link carries its
 * title). Both can be rewritten.
 */
export function recapEntry(raw: string, data: OEmbed | null): { title: string; description: string } {
  const { type } = classifyLink(raw);
  const html = text(data?.html);
  const author = text(data?.author_name);
  if (type === "x-post" && html) {
    // The tweet's words are the quote's first paragraph.
    const said = plain(html.match(/<p[^>]*>([\s\S]*?)<\/p>/i)?.[1] ?? "").replace(/\s+/g, " ");
    if (said) return { title: cut(said, 200), description: author ? `${author} on X` : "" };
  }
  if (type === "reddit-post") {
    // Some answers have a title; all have it as the quote's first link.
    const title = text(data?.title) || plain(html.match(/<a[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? "");
    const sub = raw.match(/\/r\/(\w+)/i)?.[1] ?? html.match(/\/r\/(\w+)/i)?.[1];
    const by = [author && `u/${author}`, sub && `r/${sub}`].filter(Boolean).join(" in ");
    if (title) return { title: cut(title, 200), description: by };
    const slug = raw.match(/\/comments\/\w+\/([^/?#]+)/)?.[1];
    if (slug) {
      const words = slug.replace(/_+/g, " ").trim();
      return { title: cut(words.charAt(0).toUpperCase() + words.slice(1), 200), description: by };
    }
  }
  const title = text(data?.title);
  if (title) return { title: cut(title, 200), description: author };
  return { title: FALLBACK[type] ?? new URL(raw).hostname.replace(/^www\./, ""), description: "" };
}

/** A YouTube video's id, for its picture. */
export function youtubeId(raw: string): string | null {
  if (classifyLink(raw).type !== "youtube-video") return null;
  const url = new URL(raw);
  const parts = url.pathname.split("/").filter(Boolean);
  const id = url.hostname.endsWith("youtu.be") ? parts[0] : (url.searchParams.get("v") ?? parts[1]);
  return id && /^[\w-]{6,20}$/.test(id) ? id : null;
}

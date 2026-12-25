import { find } from "linkifyjs";

/** A piece of text; with `href` when it's a web address. */
export type Piece = { text: string; href?: string };

/** Longer addresses are shown with their middle cut out, as in chat. */
const MAX_SHOWN = 90;

/** An address without the tracking that sharing adds, for the sites destiny.gg's chat does it for. */
function withoutTracking(address: string) {
  if (/(x|twitter)\.com\/\w{1,15}\/status\/\d{2,19}\?/i.test(address)) return address.split("?")[0]!;
  if (!/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be|instagram\.com)\/.*[?&](si|is|igsh|igshid|igsi|utm_source)=/i.test(address)) return address;
  const [page, query = ""] = address.split("?");
  const kept = query.split("&").filter((q) => !/^(si|is|igsh|igshid|igsi|utm_source)=/.test(q));
  return kept.length ? `${page}?${kept.join("&")}` : page!;
}

/**
 * `text` split at its links, found the way destiny.gg's chat finds them: the
 * same library (linkifyjs, so "strawwaffle.dev" counts without https://) and
 * the same tidying (chat-gui's UrlFormatter.js).
 */
export function splitLinks(text: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of find(text, { defaultProtocol: "https" })) {
    if (!/^(https?:\/\/|mailto:)/i.test(m.href)) continue;
    if (m.start > at) out.push({ text: text.slice(at, m.start) });
    const shown = withoutTracking(m.value);
    out.push({ text: shown.length > MAX_SHOWN ? `${shown.slice(0, 40)}...${shown.slice(-40)}` : shown, href: withoutTracking(m.href) });
    at = m.end;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/**
 * destiny.gg's emotes.css (linked in site.html and admin.html) draws every
 * destiny.gg emote. If it fails to load, they'd all stay blank until a
 * reload, so it's asked for again every 30 s (at most 20 times).
 *
 * Whether it arrived is read off an emote it draws (PEPE gets a background
 * picture), since a failed sheet doesn't always say so: Firefox gives it an
 * empty `sheet` and may have fired `error` before this code ran.
 */
const drawn = () => {
  const el = document.createElement("span");
  el.className = "emote PEPE";
  el.style.cssText = "position:absolute;left:-9999px;visibility:hidden";
  document.body.append(el);
  const ok = getComputedStyle(el).backgroundImage !== "none";
  el.remove();
  return ok;
};

export function keepEmoteSheet() {
  // Our own rules that keep destiny.gg's emotes looping (src/lib/emoteLoops.ts).
  const loops = document.createElement("link");
  loops.rel = "stylesheet";
  loops.href = "/api/emote-loops.css";
  document.head.append(loops);
  let link = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="emotes.css"]');
  if (!link) return;
  const base = link.href.replace(/[?&]retry=\d+$/, "");
  let tries = 0;
  const check = () => {
    if (!link || drawn() || ++tries > 20) return;
    setTimeout(() => {
      if (!link) return;
      const next = link.cloneNode() as HTMLLinkElement;
      next.href = `${base}${base.includes("?") ? "&" : "?"}retry=${tries}`;
      next.addEventListener("load", check, { once: true });
      next.addEventListener("error", check, { once: true });
      link.replaceWith(next);
      link = next;
    }, 30_000);
  };
  if (document.readyState === "complete") check();
  else addEventListener("load", check, { once: true });
}

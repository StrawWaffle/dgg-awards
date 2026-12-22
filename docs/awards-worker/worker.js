// awards.destiny.gg: shows the DGG Awards site under destiny.gg's own address.
// Cloudflare Worker for the destiny.gg zone, on the route awards.destiny.gg/*
// (in place of the redirect).
//
// Only the awards site's own cookies are passed on, so nobody's destiny.gg
// session ever reaches the awards server. Live connections (WebSocket),
// uploads and video ranges pass straight through.
const ORIGIN = "dgg-awards.strawwaffle.dev";
const COOKIES = new Set(["session", "state", "next"]);

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const publicHost = url.host;
    url.protocol = "https:";
    url.host = ORIGIN;

    const headers = new Headers(request.headers);
    const cookies = (headers.get("Cookie") ?? "")
      .split(";")
      .map((c) => c.trim())
      .filter((c) => COOKIES.has(c.split("=")[0]));
    if (cookies.length) headers.set("Cookie", cookies.join("; "));
    else headers.delete("Cookie");
    headers.delete("Authorization");

    const response = await fetch(new Request(url, { method: request.method, headers, body: request.body, redirect: "manual" }));

    // A redirect to the awards server's own address stays on this one.
    const location = response.headers.get("Location");
    if (location) {
      const to = new URL(location, url);
      if (to.host === ORIGIN) {
        to.host = publicHost;
        const moved = new Response(response.body, response);
        moved.headers.set("Location", to.toString());
        return moved;
      }
    }
    return response;
  },
};

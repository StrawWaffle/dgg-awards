import { describe, expect, test } from "bun:test";
import { oembedFor, plain, recapEntry, youtubeId } from "@/lib/recap";

const reddit = "https://www.reddit.com/r/Destiny/comments/1xmwyjs/propagandized_hasan_fan_thinks/?share_id=x";

describe("what a pasted link becomes", () => {
  test("a Reddit post: its title, and who posted it where", () => {
    const html = `<blockquote class="reddit-embed-bq"><a href="${reddit}">Fan says &#34;can&#39;t wait&#34; &amp; more</a><br> by <a href="https://www.reddit.com/user/Someone/">u/Someone</a></blockquote>`;
    expect(recapEntry(reddit, { html, author_name: "Someone" })).toEqual({ title: `Fan says "can't wait" & more`, description: "u/Someone in r/Destiny" });
  });
  test("Reddit doesn't answer: the title from the address", () => {
    expect(recapEntry(reddit, null)).toEqual({ title: "Propagandized hasan fan thinks", description: "r/Destiny" });
    expect(recapEntry("https://www.reddit.com/r/Destiny/s/AbC123", null).title).toBe("Reddit post");
  });
  test("a tweet: its words, one line, cut at 200", () => {
    const entry = (p: string) => recapEntry("https://x.com/a/status/20", { html: `<blockquote><p lang="en">${p}</p>&mdash; A</blockquote>`, author_name: "A" });
    expect(entry("just setting<br>up")).toEqual({ title: "just setting up", description: "A on X" });
    expect(entry("x".repeat(300)).title).toHaveLength(200);
  });
  test("a YouTube video, and a site that says nothing", () => {
    expect(recapEntry("https://youtu.be/dQw4w9WgXcQ", { title: "Video", author_name: "Channel" })).toEqual({ title: "Video", description: "Channel" });
    expect(recapEntry("https://www.example.com/x", null)).toEqual({ title: "example.com", description: "" });
  });
  test("only the sites' own addresses are asked", () => {
    expect(oembedFor("http://169.254.169.254/latest")).toBeNull();
    expect(new URL(oembedFor(reddit)!).host).toBe("www.reddit.com");
    expect(new URL(oembedFor("https://twitter.com/a/status/20")!).host).toBe("publish.x.com");
  });
  test("ids and entities", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://www.youtube.com/shorts/abcdefghijk")).toBe("abcdefghijk");
    expect(youtubeId("https://www.youtube.com/watch?v=../../x")).toBeNull();
    expect(plain("a &lt;b&gt; &#x41; &unknown;")).toBe("a <b> A &unknown;");
  });
});

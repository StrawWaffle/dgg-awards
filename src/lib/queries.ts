import { parseResponse } from "hono/client";
import { client } from "@/lib/client";
import type { HistoryKind } from "@/lib/data/schema";
import type { StreamableVideo, YouTubeVideo } from "@/lib/types";

// Reads throw on any non-2xx answer, so TanStack Query sees an error, as it
// did before (the old code failed while parsing the empty body).

export type Me = Awaited<ReturnType<typeof fetchAuthSession>>;
export type Config = Awaited<ReturnType<typeof fetchConfig>>;
export type Nominees = Awaited<ReturnType<typeof fetchNominees>>;
export type VoteResults = Awaited<ReturnType<typeof getVoteResults>>;

export async function fetchAuthSession() {
  return parseResponse(client.api.me.$get());
}

/** Config with the stored unix-second strings turned into numbers. */
export async function fetchConfig() {
  const config = await parseResponse(client.api.config.$get());
  const seconds = (s?: string) => (s === undefined ? undefined : Number(s));
  return {
    ...config,
    startTime: seconds(config.startTime),
    endTime: seconds(config.endTime),
  };
}

export async function fetchNominees() {
  const data = await parseResponse(client.api.nominees.$get());
  // In locked mode the server answers with the text "locked".
  if (typeof data === "string") {
    throw new Error("Nominees are locked");
  }
  return data;
}

export async function fetchUserVotes() {
  return parseResponse(client.api.vote.$get());
}

/** `preview`: admins can see results in any mode (the server checks). */
export async function getVoteResults(preview = false) {
  return parseResponse(
    client.api.vote.results.$get({ query: preview ? { preview: "1" } : {} }),
  );
}

/** Fire the vote. A refused vote (already voted, voting closed) is ignored, as before. */
export async function submitVote(categoryId: string, nomineeId: string) {
  await client.api.vote.$post({
    json: { category_id: categoryId, nominee_id: nomineeId },
  });
}

// Admin

/** The admins, or with `q` up to 20 users whose name contains it. */
export async function fetchUsers(q?: string) {
  return parseResponse(client.api.admin.users.$get({ query: q ? { q } : {} }));
}

export type AdminUser = Awaited<ReturnType<typeof fetchUsers>>[number];

export async function fetchAdminNom() {
  return parseResponse(client.api.admin.nominees.$get());
}

export type VoteFilter = { ip?: string; name?: string; awardId?: string; nomineeId?: string };

/** One page of ballots (BALLOTS_PER_PAGE in driver.ts), page numbers from 0, with how many match in all. */
export async function fetchBallots(page: number, filter: VoteFilter = {}) {
  return parseResponse(
    client.api.admin.votes.$get({
      query: {
        page: page.toString(),
        filter_ip: filter.ip || undefined,
        filter_name: filter.name || undefined,
        filter_award: filter.awardId || undefined,
        filter_nominee: filter.nomineeId || undefined,
      },
    }),
  );
}

export async function fetchVoteStats() {
  return parseResponse(client.api.admin.stats.$get());
}

export async function deleteCategory(id: string) {
  await ok(await client.api.admin.category.$delete({ query: { id } }), "Couldn't delete the category");
}

export async function deleteNominee(categoryId: string, id: string) {
  await okOrAsk((force) => client.api.admin.nominee.$delete({ query: { categoryId, id, ...(force ? { force: "1" } : {}) } }), "Couldn't delete the nominee");
}

/** Add categories from an export file. Returns how many. */
export async function importNominees(text: string) {
  const res = await client.api.admin.import.$post({ form: { data: text } }, { init: { redirect: "manual" } });
  // Success answers with a redirect back to the admin page (it's a form post too).
  if (res.status === 400) throw new Error("That file isn't in the export format.");
  if (res.type !== "opaqueredirect" && res.status !== 302) await ok(res, "Couldn't import");
}

export type NomineePatch = Parameters<
  typeof client.api.admin.nominee.$patch
>[0]["json"];

// Editor calls: unlike the fire-and-forget helpers above, these throw an
// Error carrying the server's message, so the form can show what went wrong.

export type AdminCategory = Awaited<ReturnType<typeof fetchAdminNom>>[number];
export type AdminNominee = AdminCategory["options"][number];
export type Issue = Awaited<ReturnType<typeof fetchChecks>>[number];
export type DggProfile = Awaited<ReturnType<typeof fetchDggProfile>>;

async function ok(
  res: { ok: boolean; status: number; text(): Promise<string> },
  fallback: string,
) {
  if (res.ok) return;
  const text = await res.text().catch(() => "");
  throw new Error(text || `${fallback} (${res.status})`);
}

/**
 * A change to an award people are voting on: the server answers 423 with why
 * not, and it goes ahead only if the admin says so.
 */
async function okOrAsk(send: (force: boolean) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>, fallback: string) {
  let res = await send(false);
  if (res.status === 423) {
    if (!confirm(`${await res.text()}\n\nDo it anyway?`)) throw new Error("Nothing was changed: voting on this award is open.");
    res = await send(true);
  }
  await ok(res, fallback);
  return res;
}

export type CategoryCreate = Parameters<typeof client.api.admin.categories.$post>[0]["json"];

/** Returns the new category's id. */
export async function createCategory(data: CategoryCreate) {
  const res = await client.api.admin.categories.$post({ json: data });
  await ok(res, "Couldn't add the category");
  return (await res.json()) as { id: string };
}

export type NomineeCreate = Parameters<typeof client.api.admin.nominees.$post>[0]["json"];

/** Returns the new nominee's id. */
export async function createNominee(data: NomineeCreate) {
  let res!: Response;
  await okOrAsk(async (force) => (res = (await client.api.admin.nominees.$post({ json: { ...data, force } })) as unknown as Response), "Couldn't add the nominee");
  return (await res.json()) as { id: string; categoryId: string };
}

/** Add a link to the community recap. `known` is false when its title is only a guess. */
export async function addRecapLink(url: string) {
  const res = await client.api.admin.recap.$post({ json: { url } });
  await ok(res, "Couldn't add the link");
  return (await res.json()) as { id: string; known: boolean };
}

export async function saveCategoryOrder(ids: string[]) {
  await ok(await client.api.admin.categories.order.$put({ json: { ids } }), "Couldn't save the order");
}

export async function saveNomineeOrder(categoryId: string, ids: string[]) {
  await ok(await client.api.admin.nominees.order.$put({ json: { categoryId, ids } }), "Couldn't save the order");
}

export type HistoryFilter = { kind?: HistoryKind; categoryId?: string; nomineeId?: string };
export type HistoryEntry = Awaited<ReturnType<typeof fetchHistory>>[number];

/** Edit history, newest first, 50 a page. */
export async function fetchHistory(page = 0, filter: HistoryFilter = {}) {
  return parseResponse(
    client.api.admin.history.$get({
      query: {
        page: String(page),
        ...(filter.kind ? { kind: filter.kind } : {}),
        ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
        ...(filter.nomineeId ? { nomineeId: filter.nomineeId } : {}),
      },
    }),
  );
}

/** Undo refused; `fields` lists what was edited again since, if that's why. */
export class UndoRefused extends Error {
  constructor(
    message: string,
    public fields: string[],
    /** Offer "Undo anyway". */
    public canForce: boolean,
  ) {
    super(message);
  }
}

export async function undoHistory(id: number, force = false) {
  const res = await client.api.admin.history[":id"].undo.$post({ param: { id: String(id) }, json: { force } });
  if (res.status === 409) {
    const body = (await res.json()) as { message: string; fields: string[]; canForce: boolean };
    throw new UndoRefused(body.message, body.fields, body.canForce);
  }
  await ok(res, "Couldn't undo that");
}

export async function fetchChecks() {
  return parseResponse(client.api.admin.checks.$get());
}

export async function saveNominee(data: NomineePatch) {
  await okOrAsk((force) => client.api.admin.nominee.$patch({ json: { ...data, force } }), "Couldn't save the nominee");
}

export type CategoryPatch = Parameters<typeof client.api.admin.category.$patch>[0]["json"];

export async function saveCategory(data: CategoryPatch) {
  await ok(await client.api.admin.category.$patch({ json: data }), "Couldn't save the category");
}

export type SettingsPatch = Parameters<typeof client.api.admin.settings.$patch>[0]["json"];

export async function saveSettings(data: SettingsPatch) {
  const res = await client.api.admin.settings.$patch({ json: data });
  await ok(res, "Couldn't save the settings");
}

export async function buildClip(categoryId: string, id: string) {
  await ok(await client.api.admin.clip.$post({ json: { categoryId, id } }), "Couldn't start the clip");
}

export async function removeClip(categoryId: string, id: string) {
  await ok(await client.api.admin.clip.$delete({ query: { categoryId, id } }), "Couldn't remove the clip");
}

/** When the database and media last went to Google Drive. */
export async function fetchBackupStatus() {
  return parseResponse(client.api.admin.backup.status.$get());
}

export async function backupNow() {
  await ok(await client.api.admin.backup.now.$post(), "The backup failed");
}

/** Replace the whole database with a backup. Returns rows restored per table. */
export async function restoreBackup(file: File, password: string) {
  const res = await client.api.admin.backup.restore.$post({ form: { file, ...(password ? { password } : {}) } });
  if (!res.ok) throw new Error((await res.text()) || "Couldn't restore that backup");
  return ((await res.json()) as { counts: Record<string, number> }).counts;
}

/** The video library on the server. */
export async function fetchLibrary() {
  return parseResponse(client.api.admin.library.$get());
}
export type LibraryItem = Awaited<ReturnType<typeof fetchLibrary>>[number];

export async function clipFromLibrary(categoryId: string, id: string, path: string, start: number | null, end: number | null) {
  await ok(
    await client.api.admin.clip.library.$post({ json: { categoryId, id, path, start, end } }),
    "Couldn't make the clip",
  );
}

export async function pickThumbnail(categoryId: string, id: string, at: number) {
  await ok(
    await client.api.admin.thumbnail.$post({ json: { categoryId, id, at } }),
    "Couldn't take that frame",
  );
}

/** `at`: the picture is (cropped from) the clip's frame this many seconds in. */
export async function uploadThumbnail(categoryId: string, id: string, file: File, at?: number) {
  await ok(
    await client.api.admin.thumbnail.upload.$post({ form: { categoryId, id, file, ...(at != null ? { at: String(at) } : {}) } }),
    "Couldn't use that image",
  );
}

/** The clip's frame `at` seconds in, at full size, as a file for the cropper. */
export async function fetchClipFrame(categoryId: string, id: string, at: number) {
  const res = await client.api.admin.clip.frame.$get({ query: { categoryId, id, at: String(at) } });
  if (!res.ok) throw new Error((await res.text()) || "Couldn't get that frame");
  return new File([await res.blob()], `frame-${at}s.jpg`, { type: "image/jpeg" });
}

export async function removeThumbnail(categoryId: string, id: string) {
  await ok(await client.api.admin.thumbnail.$delete({ query: { categoryId, id } }), "Couldn't remove the picture");
}

/** A destiny.gg membership card; null if there's no such user. */
export async function fetchDggProfile(name: string) {
  const res = await client.api.admin["dgg-profile"][":name"].$get({ param: { name } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Couldn't load the profile (${res.status})`);
  return parseResponse(Promise.resolve(res));
}

export async function setAdmin(uid: number, admin: boolean) {
  await ok(await client.api.admin.user.$patch({ json: { uid, admin } }), "Couldn't change that");
}

export async function saveAwardDates(json: { id: string; opensAt: number; closesAt: number }) {
  await ok(await client.api.admin["award-dates"].$patch({ json }), "Couldn't save those dates");
}

export async function fetchReviewers() {
  return parseResponse(client.api.admin.reviewers.$get());
}

export async function setReviewer(uid: number, reviewer: boolean) {
  await ok(await client.api.admin.reviewer.$patch({ json: { uid, reviewer } }), "Couldn't change that");
}

// Third-party lookups, not our API.

export async function fetchStreamableData(shortcode?: string) {
  if (shortcode === undefined) {
    return null;
  }
  const response = await fetch(`https://api.streamable.com/videos/${shortcode}`);
  return (await response.json()) as StreamableVideo;
}

export async function fetchYouTubeEmbedData(videoId?: string) {
  if (!videoId) {
    return null;
  }

  const response = await fetch(
    `https://youtube.com/oembed?url=https://youtu.be/${videoId}`,
  );

  try {
    const json: YouTubeVideo = await response.json();
    return json;
  } catch (error) {
    return null;
  }
}

/** Save the year in chat as edited on its page. */
export type ChatReviewSave = Parameters<(typeof client.api.admin)["chat-review"]["$put"]>[0]["json"];
export async function saveChatReview(body: ChatReviewSave) {
  await ok(await client.api.admin["chat-review"].$put({ json: body }), "Couldn't save the page");
}

/** A round's dates, on every award in it. */
export async function saveRoundDates(body: { name: string; opensAt: number; closesAt: number }) {
  await ok(await client.api.admin.round.$patch({ json: body }), "Couldn't save the dates");
}

/** DGGer's next round: who goes through. */
export async function fetchAdvancePlan(step: "groups" | "final") {
  const res = await client.api.admin.advance.$get({ query: { step } });
  if (!res.ok) throw new Error((await res.text()) || `Couldn't count (${res.status})`);
  return res.json();
}
export type AdvancePlan = Awaited<ReturnType<typeof fetchAdvancePlan>>;

/** Advance DGGer with the confirmed picks. */
export async function advanceDgger(body: { step: "groups" | "final"; picks: { from: string; id: string; to: string }[] }) {
  await ok(await client.api.admin.advance.$post({ json: body }), "Couldn't advance");
}

/** The clip finder's current upload for a year (null if none). */
export async function fetchClipFinder(year: number) {
  const res = await client.api.admin["clip-finder"].$get({ query: { year: String(year) } });
  if (!res.ok) throw new Error((await res.text()) || `Couldn't load the clip finder (${res.status})`);
  return res.json();
}
export type ClipFinder = NonNullable<Awaited<ReturnType<typeof fetchClipFinder>>>;

/** Upload the clip finder's clips.json. */
export type ClipFinderUpload = Parameters<(typeof client.api.admin)["clip-finder"]["$put"]>[0]["json"];
export async function uploadClipFinder(doc: ClipFinderUpload) {
  await ok(await client.api.admin["clip-finder"].$put({ json: doc }), "Couldn't load the file");
}

/** Ask the chat archive to build the year's clips.json. */
export async function startClipBuild(year: number) {
  await ok(await client.api.admin["clip-finder"].build.$post({ json: { year } }), "Couldn't ask the chat archive");
}

/** The year's archive build (null if none was asked for). */
export async function fetchClipBuild(year: number) {
  const res = await client.api.admin["clip-finder"].build.$get({ query: { year: String(year) } });
  if (!res.ok) throw new Error((await res.text()) || `Couldn't reach the chat archive (${res.status})`);
  return res.json();
}
export type ClipBuild = NonNullable<Awaited<ReturnType<typeof fetchClipBuild>>>;

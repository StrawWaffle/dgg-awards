// Request schemas. Each one is the single definition of what a route accepts:
// the server validates with it and the client's request types come from it.
import { z } from "zod";
import { linkTypes } from "@/lib/links";
import { votingStyles } from "@/lib/voting";
import type { ImportableData, ViewingMode } from "@/lib/types";

const required = z.string().min(1);
const renderType = z.enum(["default", "compact"]);

export const viewingModes = ["idle", "locked", "reviewing", "voting"] as const;
viewingModes satisfies readonly ViewingMode[];

/**
 * A ballot. Single-pick categories take `nominee_id` (the 2025 shape);
 * ranked ones take `ranking`, best first; points ones (a top 10) take
 * `places`, best first, each a group of equals. Which one a category needs
 * is checked against its voting style in the route.
 */
export const voteSubmit = z.union([
  z.object({ category_id: required, nominee_id: required }),
  z.object({ category_id: required, ranking: z.array(required).min(1).max(100) }),
  z.object({ category_id: required, places: z.array(z.array(required).min(1).max(10)).min(1).max(10) }),
]);

export const resultsQuery = z.object({ preview: z.literal("1").optional() });

/** An uncaught error in a visitor's browser (src/lib/clientErrors.ts). Long text is cut, not refused. */
const cut = (n: number) => z.string().transform((s) => s.slice(0, n));
export const clientError = z.object({
  kind: z.enum(["error", "rejection"]),
  message: cut(1000),
  page: cut(300),
  /** The build the page loaded (src/lib/version.ts); "" before it's known. */
  version: cut(40),
  screen: z.object({ w: z.number(), h: z.number(), dpr: z.number() }).optional(),
});

export const settingsPatch = z
  .object({
    awardYear: z.number().int().min(2000).max(2100).optional(),
    defaultVotingStyle: z.enum(votingStyles).optional(),
    /** Unix seconds. Voting is open between them in voting mode. */
    startTime: z.number().int().positive().optional(),
    endTime: z.number().int().positive().optional(),
    viewingMode: z.enum(viewingModes).optional(),
    /** Keep voters' IP addresses / browsers with new sign-ins and votes. */
    recordIp: z.boolean().optional(),
    recordAgent: z.boolean().optional(),
  })
  .refine((s) => s.startTime === undefined || s.endTime === undefined || s.startTime < s.endTime, {
    message: "Voting has to end after it starts",
  });

// Admin forms are plain HTML <form> posts, so every field arrives as a string.
/** An optional form field: blank means not given. */
const blankable = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), schema.optional());

export const categoryForm = z.object({
  category_id: required,
  category_title: required,
  category_description: required,
  voting_style: blankable(z.enum(votingStyles)),
});

// Nominee details added after 2025. The schemas check shape only; whether the
// data is good (right year, specific link…) is src/lib/nominee-checks.ts.
/** Do it though voting on the award is open (src/server/open-awards.ts). */
const force = z.boolean().optional();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
const seconds = z.number().int().min(0);
const nomineeDetails = {
  date: isoDate.nullable().optional(),
  linkType: z.enum(linkTypes).nullable().optional(),
  clipStart: seconds.nullable().optional(),
  clipEnd: seconds.nullable().optional(),
  /** Admin-only: the number on the organisers' list. */
  listNumber: z.number().int().min(1).max(99999).nullable().optional(),
  /** Admin-only: the nominee's destiny.gg username, if a chatter. */
  chatName: z.string().regex(/^[A-Za-z0-9_]{1,40}$/, "A destiny.gg username, as it shows in chat.").nullable().optional(),
  /** Admin-only: a line shown beside the nominee if they win. */
  winnerLine: z.string().max(300).nullable().optional(),
};

export const nomineeForm = z.object({
  force: z.string().optional(),
  nominee_id: required,
  category_id: required,
  nominee_title: required,
  nominee_description: required,
  url: required,
  image_id: z.string().optional(),
  video_id: z.string().optional(),
  date: blankable(isoDate),
  link_type: blankable(z.enum(linkTypes)),
  clip_start: blankable(z.coerce.number().pipe(seconds)),
  clip_end: blankable(z.coerce.number().pipe(seconds)),
});

/** Unix seconds; parsed the way parseInt always did ("12abc" is 12). */
const unixSeconds = required
  .transform((s) => parseInt(s))
  .refine((n) => !Number.isNaN(n));

export const configForm = z.object({
  starting_time: unixSeconds,
  ending_time: unixSeconds,
  viewing_config: z.enum(viewingModes),
});

/** New category from the editor. The id comes from the title if not given. */
export const categoryCreate = z.object({
  id: z.string().regex(/^[a-z0-9_-]{1,40}$/).optional(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(""),
  votingStyle: z.enum(votingStyles).nullable().optional(),
});

/** New nominee from the editor: just a title (and maybe a link) to start. */
export const nomineeCreate = z.object({
  categoryId: required,
  id: z.string().regex(/^[a-z0-9_-]{1,40}$/).optional(),
  title: z.string().trim().min(1).max(200),
  url: z.string().trim().url().nullable().optional(),
  force,
});

/** A link for the community recap (src/lib/recap.ts). */
export const recapLink = z.object({ url: z.string().trim().url().max(2000).regex(/^https?:/i, "A web address.") });

export const categoryPatch = z.object({
  id: required,
  title: z.string().optional(),
  description: z.string().optional(),
  /** null: follow the site default. */
  votingStyle: z.enum(votingStyles).nullable().optional(),
  hidden: z.boolean().optional(),
  askDates: z.boolean().optional(),
  /** The announcer video's link; null takes it away. */
  announcerUrl: z.string().trim().url().nullable().optional(),
  /** Only null: take the uploaded announcer video away (the file is kept, for undo). */
  announcerKey: z.null().optional(),
  /** The round it belongs to (src/lib/rounds.ts); null or empty for none. */
  round: z.string().trim().max(60).nullable().optional(),
  /** Ranked awards: rank at most this many; null for any number. */
  rankLimit: z.number().int().min(1).max(50).nullable().optional(),
  /** Shown at the end, not voted on. */
  showcase: z.boolean().optional(),
});

/** Advancing DGGer: the plan to show, then the picks an admin confirmed. */
export const advanceQuery = z.object({ step: z.enum(["groups", "final"]) });
export const advanceBody = z.object({
  step: z.enum(["groups", "final"]),
  picks: z.array(z.object({ from: required, id: required, to: required })).min(1).max(20),
});

/** A round's dates, set on every award in it (seconds). */
export const roundDates = z
  .object({ name: required, opensAt: z.number().int().positive(), closesAt: z.number().int().positive() })
  .refine((r) => r.opensAt < r.closesAt, "A round must close after it opens.");

/** One award's own dates, inside its round (DGGer's groups, one a day). */
export const awardDates = z
  .object({ id: required, opensAt: z.number().int().positive(), closesAt: z.number().int().positive() })
  .refine((r) => r.opensAt < r.closesAt, "It has to close after it opens.");

/** An announcer video for an award, uploaded as a file. */
export const announcerUpload = z.object({ categoryId: required, file: z.instanceof(File) });

export const nomineePatch = z.object({
  id: required,
  categoryId: required,
  title: z.string().optional(),
  description: z.string().optional(),
  url: z.string().nullable().optional(),
  imageId: z.string().nullable().optional(),
  videoId: z.string().nullable().optional(),
  renderType: renderType.nullable().optional(),
  /** A destiny.gg emote name, shown while there's no picture. */
  // Some have dashes (buddy-nutcheck), and one is a whole sentence of them.
  emote: z.string().regex(/^[A-Za-z0-9_-]{1,120}$/, "An emote name, as typed in chat.").nullable().optional(),
  ...nomineeDetails,
  force,
});

/** Make a user admin (a bare uid, as before) or set it either way. */
export const userAdminBody = z.union([
  z.number().int().transform((uid) => ({ uid, admin: true })),
  z.object({ uid: z.number().int(), admin: z.boolean() }),
]);

export const userReviewerBody = z.object({ uid: z.number().int(), reviewer: z.boolean() });

/** Admins only, or users whose name contains `q`. */
export const usersQuery = z.object({ q: z.string().trim().min(1).max(40).optional() });

export const idQuery = z.object({ id: required });

export const historyQuery = z.object({
  page: z.coerce.number().int().min(0).optional(),
  kind: z.enum(["category", "nominee", "settings", "admin", "order", "import", "page"]).optional(),
  categoryId: z.string().min(1).optional(),
  nomineeId: z.string().min(1).optional(),
  uid: z.coerce.number().int().optional(),
});

export const undoBody = z.object({ force: z.boolean().default(false) });

/** A new display order: every id, first to last. */
export const categoryOrder = z.object({ ids: z.array(required).min(1) });
export const nomineeOrder = z.object({ categoryId: required, ids: z.array(required).min(1) });

export const nomineeQuery = z.object({ categoryId: required, id: required });
export const nomineeDelete = nomineeQuery.extend({ force: z.string().optional() });

/** Which nominee (in a JSON body). */
export const nomineeRef = z.object({ categoryId: required, id: required });

export const thumbnailAt = nomineeRef.extend({ at: z.number().min(0) });

export const thumbnailUpload = z.object({
  categoryId: required,
  id: required,
  file: z.instanceof(File),
  /** The picture is (cropped from) the clip's frame this many seconds in. */
  at: z.coerce.number().min(0).optional(),
});

/** A frame of a nominee's clip, at full size, to crop in the editor. */
export const clipFrameQuery = z.object({ categoryId: required, id: required, at: z.coerce.number().min(0) });

/** A video to make the clip from; start and end in seconds, either optional. */
export const clipUpload = z.object({
  categoryId: required,
  id: required,
  file: z.instanceof(File),
  start: z.coerce.number().nonnegative().optional(),
  end: z.coerce.number().positive().optional(),
});

/** A clip cut from a video in the library. */
export const clipFromLibrary = z.object({
  categoryId: required,
  id: required,
  path: required,
  start: z.number().nonnegative().nullable().optional(),
  end: z.number().positive().nullable().optional(),
});

export const libraryFileQuery = z.object({ path: required });

/** A full backup to restore: a .db file, or an encrypted .db.enc (password optional: the site's own is tried). */
export const restoreForm = z.object({
  file: z.instanceof(File),
  password: z.string().optional(),
});

export const votesQuery = z.object({
  filter_ip: z.string().optional(),
  filter_uid: z.string().regex(/^-?\d+$/).optional(),
  filter_name: z.string().trim().min(1).optional(),
  filter_award: z.string().min(1).optional(),
  filter_nominee: z.string().min(1).optional(),
  page: z.string().regex(/^\d+$/).optional(),
});

/** A stored clip or thumbnail, as the export writes it: never a path out. */
const mediaKey = z
  .string()
  .regex(/^(clips|thumbs)\/[\w.\/-]+$/)
  .refine((k) => !k.includes(".."))
  .nullable()
  .optional();

/** The export format (GET /api/admin/export), which import reads back. */
export const importedData = z.array(
  z.object({
    id: required,
    title: z.string(),
    description: z.string(),
    votingStyle: z.enum(votingStyles).nullable().optional(),
    hidden: z.boolean().optional(),
    askDates: z.boolean().optional(),
    options: z.array(
      z.object({
        id: required,
        title: z.string(),
        description: z.string(),
        url: z.string().nullable(),
        imageId: z.string().nullable(),
        videoId: z.string().nullable(),
        renderType: renderType.nullable(),
        ...nomineeDetails,
        clipKey: mediaKey,
        clipStatus: z.enum(["ready"]).nullable().optional(),
        thumbnailKey: mediaKey,
        thumbnailAt: z.number().min(0).nullable().optional(),
      }),
    ),
  }),
) satisfies z.ZodType<ImportableData>;

/** The import form carries the data as one JSON string field. */
export const importForm = z.object({
  data: z.string().transform((raw, ctx) => {
    try {
      return importedData.parse(JSON.parse(raw));
    } catch {
      ctx.addIssue({ code: "custom", message: "invalid import data" });
      return z.NEVER;
    }
  }),
});

// The year in chat as edited on the page (src/archive/chat-<year>.json's
// shape, plus `copy` and `extra`). Checked in full, so a save can't leave the
// page unable to draw.
const words = z.string().max(5000);
const count = z.number().finite();
const reviewCard = z.object({ emote: words, big: words, title: words, text: words });
const reviewBar = z.object({ name: words, value: count, sub: words.optional(), emote: words.optional() });
const reviewChip = z.object({ label: words, n: count });
const reviewCrown = z.object({ nick: words, n: count }).nullable();
export const chatReview = z.object({
  year: words,
  from: words,
  through: words,
  days: count,
  numbers: z.array(z.object({ label: words, value: count, note: words })),
  emotes: z.object({ cards: z.array(reviewCard), top: z.array(reviewBar), users: z.array(reviewBar) }),
  combos: z.object({
    cards: z.array(reviewCard),
    top: z.array(
      z.object({ emote: words, size: count, people: count, date: words, brokenBy: words, breaking: words.nullable() }),
    ),
    joiners: z.array(reviewBar),
    breakers: z.array(reviewBar),
  }),
  names: z.object({
    cards: z.array(reviewCard),
    months: z.array(words),
    crowns: z.array(z.object({ target: words, year: reviewCrown, months: z.array(reviewCrown) })),
  }),
  tags: z.object({
    cards: z.array(reviewCard),
    duos: z.array(z.object({ a: words, b: words, ab: count, ba: count, note: words.nullable() })),
    unrequited: z.array(z.object({ a: words, b: words, ab: count, ba: count })),
    tagged: z.array(reviewBar),
  }),
  greentext: z.object({
    cards: z.array(reviewCard),
    top: z.array(reviewBar),
    quotes: z.array(z.object({ who: words, text: words, note: words, link: words.optional() })),
  }),
  links: z.object({
    cards: z.array(reviewCard),
    top: z.array(
      z.object({
        rank: count,
        who: words,
        reactions: count,
        people: count,
        date: words,
        text: words,
        link: z.object({ url: words, label: words }).nullable(),
        note: words,
      }),
    ),
  }),
  law: z.object({
    cards: z.array(reviewCard),
    mods: z.array(reviewBar),
    banReasons: z.array(reviewChip),
    nuked: z.array(reviewChip),
    linkRules: z.array(reviewChip),
    flyers: z.array(reviewCard),
  }),
  notTags: z.array(words),
  /** The page's own words (headings, notes), by key, where they've been rewritten. */
  copy: z.record(z.string().max(100), words).optional(),
  /** Sections added on the page, after the built ones. */
  extra: z
    .array(z.object({ id: z.string().max(100), title: words, emote: words, intro: words, cards: z.array(reviewCard) }))
    .optional(),
});
export const chatReviewSave = z.object({ year: z.string().regex(/^\d{4}$/), data: chatReview });

/**
 * The clip finder's output (dgg-scs tools/clip-finder, clips.json): emote
 * spikes in the year's chat, each tied to a moment in a VOD.
 */
const short = z.string().max(1000);
const clipSpike = z.object({
  emote: short,
  window: z.number().int().positive(),
  list: z.enum(["chatters", "stands out"]),
  rank: z.number().int().positive(),
  users: z.number().int().nonnegative(),
  other: z.number().int().nonnegative(),
  vod: short,
  offset: z.number().int(),
  at: short,
  peak: short,
  firstTs: short,
  firstNick: short,
  chatters: z.number().int().nonnegative(),
  emotes: z.array(z.tuple([short, z.number().int()])).max(20),
  before: z.array(z.tuple([short, short])).max(20),
  during: z.array(z.tuple([short, short])).max(20),
});
export const clipFinderDoc = z.object({
  year: z.number().int().min(2000).max(2100),
  built: z.string().regex(/^[\d\-T:+Z.]+$/),
  chatThrough: short,
  lead: z.number().int(),
  spacing: z.number().int(),
  perVod: z.number().int(),
  windows: z.array(z.number().int().positive()).max(10),
  vodCount: z.number().int(),
  pinned: z.number().int(),
  emotes: z.array(z.object({ emote: short, award: short.nullable() })).max(50),
  vods: z.record(
    short,
    z.object({
      date: short,
      title: short,
      start: short.nullable(),
      pinned: z.boolean(),
      topics: z.array(z.tuple([z.number().int(), short, short, z.number().int()])).max(2000),
    }),
  ),
  spikes: z.array(clipSpike).max(20000),
});
export type ClipFinderDoc = z.infer<typeof clipFinderDoc>;
export const clipFinderQuery = z.object({ year: z.coerce.number().int().min(2000).max(2100) });

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChatText, Emote, EmoteRow, addEmotePictures, emoteElement, isBoxy, onBoxy, paintEmotes } from "@/lab/Emote";
import { type Clip, ClipPlayer } from "@/lab/ClipPlayer";
import { Sketch } from "@/lab/sketch";
import { type FeedHandle, type FeedStatus, liveFeed, replayFeed, simulatedFeed } from "@/lab/chatFeed";
import { REPLAYS } from "@/lab/replays";
import { type Levels, type Source, music, useFrame, useMusic } from "@/lab/music";
import { toggleMusic } from "@/lab/MusicBar";
import { useBursts } from "@/lab/Bursts";
import { type Award, boardOf, decidedByRunoff, loadResults } from "@/lab/Results";
import { isRecap } from "@/lib/recap";
import { DvdMenu, RecapCard, type ShowAward, TitleCard, WinnerBubble, WinnerCard, type WinnerWords, loadShow, winnerOf as winningNominee } from "@/lab/Scenes";
import { type ChatFilters, LONG_AT, Removals, RepeatGuard, badWords, cleanMessage, loadFilters, saveFilters, withoutEmotes } from "@/lab/chatFilter";
import { ResultsBoard } from "@/lab/StageRunoff";
import { loadSimulated } from "@/lab/Summary";
import { DGGER, isEarlierRound, splitEarlierRounds } from "@/lib/dgger";
import { pageVersion, updateReady } from "@/lib/version";
import { retry } from "@/lib/retry";
import { type Box, type Layout, Movable, defaultLayout, loadLayout, rectStyle, saveLayout } from "@/lab/StageLayout";
import { type Dancer, type Moves, MOVES, dance, jump, lift, squash, standing } from "@/lab/dance";
import { SCENES, type Scene, type ShowCommand, ShowControls, type ShowState, popOutControls, useStageChannel } from "@/lab/StageControls";
import type { ChatSummary } from "@/server/lab/chat-aggregator";

type Npc = Dancer & {
  el: HTMLDivElement;
  /** The "text" span its emote (or group of emotes) is drawn in. */
  wrap: HTMLSpanElement;
  bubble: HTMLDivElement;
  /** Flying in the sky beside the scene, under a propeller hat, rather than walking the floor. */
  fly: boolean;
  hat: HTMLImageElement | null;
  /** How high it flies (0 top, 1 just over the horizon), and where in its bob it is. */
  alt: number;
  phase: number;
  /** Which side of the scene it flies on. */
  side: "left" | "right";
  nick: string;
  emote: string;
  x: number;
  /** 0 (back) to 1 (front): lane on the floor, drawn now. */
  depth: number;
  /** Their own lane, and a fixed roll that decides whether they make room. */
  home: number;
  roll: number;
  vx: number;
  opacity: number;
  /** Walking in from an edge to `targetX`, then wandering. */
  entering: boolean;
  targetX: number;
  bornAt: number;
  /** Walking off; removed once it's off stage or faded out. */
  leaving: boolean;
  lastSeen: number;
  bubbleUntil: number;
  clapUntil: number;
  /** The emote to go back to after clapping. */
  restore: string;
  /** While a clip plays everyone is the MMMM fish (rinlux: moving emotes distract); their own emote, for after. */
  beforeClip?: string;
  /** While a clip plays: the spot beside it to walk to and sit at. */
  parkX?: number;
  /** Its unscaled size, measured when needed (0: measure again). */
  w: number;
  h: number;
};

/**
 * One line in the chat column: someone's emote, someone's words (highlighted
 * if they're verified; "<censored>" once a moderator takes them down, if set
 * so), or a combo. `msgId` is omnichat's, for a deleted message.
 */
type Line =
  | { id: number; kind: "emote"; nick: string; flair: string | null; platform?: string; msgId?: string; emote: string; seq?: string[] }
  | {
      id: number;
      kind: "said";
      nick: string;
      flair: string | null;
      platform?: string;
      msgId?: string;
      text: string;
      emotes?: Record<string, string>;
      verified?: boolean;
      censored?: boolean;
    }
  | { id: number; kind: "combo"; emote: string; count: number };
/** Words a quarter second, at most, so the column stays readable in a flood. */
const WORD_LINES = 2;

/** A character stays at least this long before it can be swapped out to make room. */
const MIN_STAY_MS = 12_000;

/**
 * Who's on stage, set in the gear's settings and remembered per browser:
 * - `who`: everyone who chats, or only emote-only messages
 * - `stayMin`: minutes someone stays after their last message
 * - `arrivals`: new characters a second at most, so the cast changes gradually
 * - `whenFull`: keep who's there (as dgg-radio does), or swap in newcomers
 */
const CAST_KEY = "lab.stage";
type Cast = {
  max: number;
  names: boolean;
  showSaid: boolean;
  /** Speech bubbles over characters: anyone's words (a few at a time), verified people's only, or none. */
  bubbles: "anyone" | "verified" | "off";
  who: "everyone" | "emotes";
  stayMin: number;
  arrivals: number;
  whenFull: "keep" | "swap";
  /** The share of newcomers who fly in the sky beside the scene. */
  fly: number;
  /** How they move to the music (rinlux found everyone jumping at once jittery): see `Moves`. */
  moves: Moves;
};
const CAST_DEFAULTS: Cast = {
  max: 60,
  names: true,
  showSaid: true,
  who: "everyone",
  stayMin: 5,
  arrivals: 2,
  whenFull: "keep",
  fly: 0.2,
  bubbles: "anyone",
  moves: "some",
};
function loadCast(): Cast {
  try {
    return { ...CAST_DEFAULTS, ...JSON.parse(localStorage.getItem(CAST_KEY) ?? "{}") };
  } catch {
    return CAST_DEFAULTS;
  }
}

/** Emotes that come with their own propeller hat, so don't get another. */
const HATTED = new Set(["Cucked"]);

function setEmote(npc: Npc, emote: string) {
  // A boxy picture emote (src/lab/Emote.tsx) isn't worn: they keep the one they have.
  if (npc.emote === emote || isBoxy(emote)) return;
  npc.emote = emote;
  npc.w = 0;
  paintEmotes(npc.wrap, emote);
  if (npc.hat) npc.hat.style.visibility = emote.split(" ").some((e) => HATTED.has(e)) ? "hidden" : "";
}

/** Wide enough for a flyer: a strip of sky beside the scene narrower than this stays empty. */
const MIN_STRIP = 70;

/** How wide each scene's box is, within the layout's box for the scenes. */
const SCENE_WIDTH: Record<Scene, string> = {
  title: "min(900px, 100%)",
  options: "min(1000px, 100%)",
  results: "min(860px, 94%)",
  winner: "min(560px, 72%)",
};

/** DGGer's wildcards and groups in the show, on or off, remembered per browser. */
const EARLIER_KEY = "lab.stage.earlier";

/** The camera slot's drawn frame and hint, on or off, remembered per browser. */
const FRAME_KEY = "lab.stage.frame";
function loadFrame() {
  if (URL_SETTINGS.frame !== null) return URL_SETTINGS.frame;
  try {
    return localStorage.getItem(FRAME_KEY) !== "off";
  } catch {
    return true;
  }
}

/** A spot beside the middle box `sides`, on the left or the right. */
function sideSpot(toLeft: boolean, sides: { left: number; right: number }, width: number, size = 44) {
  const lo = toLeft ? 8 : sides.right + 14;
  const hi = toLeft ? sides.left - size - 14 : width - size - 8;
  return lo <= hi ? lo + Math.random() * (hi - lo) : toLeft ? Math.max(0, hi) : Math.min(width - 40, lo);
}

/** An element's box within `stage`, from layout offsets (transforms ignored). */
function boxIn(el: HTMLElement, stage: Element | null) {
  let left = 0;
  let top = 0;
  for (let e: HTMLElement | null = el; e && e !== stage; e = e.offsetParent as HTMLElement | null) {
    left += e.offsetLeft;
    top += e.offsetTop;
  }
  return { left, right: left + el.offsetWidth, top, bottom: top + el.offsetHeight };
}
/** The same, in the floor's coordinates (the floor may start right of the chat column). */
function boxOnFloor(el: HTMLElement, floor: HTMLElement) {
  const b = boxIn(el, floor.offsetParent);
  return { left: b.left - floor.offsetLeft, right: b.right - floor.offsetLeft, top: b.top - floor.offsetTop, bottom: b.bottom - floor.offsetTop };
}

/** The results page's simulated votes, in the shape the reveal takes (last place first). */
async function simulatedResults(): Promise<Award[]> {
  return (await loadSimulated()).map((a) => ({
    id: a.id,
    title: a.title,
    total: a.total ?? 0,
    ...(a.points ? { unit: "points" as const } : {}),
    ranked: a.ranked ?? false,
    rounds: a.rounds,
    results: [...a.standings].reverse().map((r) => ({ id: r.id, title: r.title, count: (a.points ? r.points : r.count) ?? 0, percentage: r.percentage, isWinner: r.isWinner })),
  }));
}

const nickClass = (flair: string | null) => `nick${flair ? ` nick-${flair}` : ""}`;

/** What the small mark beside a non-destiny.gg name says. */
const PLATFORM_MARK: Record<string, string> = { kick: "K", youtube: "YT", twitch: "TW" };
function PlatformMark({ platform }: { platform?: string }) {
  if (!platform) return null;
  return (
    <span className={`platform-mark ${platform}`} title={`On ${platform[0]!.toUpperCase()}${platform.slice(1)}`}>
      {PLATFORM_MARK[platform] ?? platform.slice(0, 2).toUpperCase()}
    </span>
  );
}

type Feed = "sim" | "replay" | "omnichat" | "dgg" | "gum";
const FEEDS: Feed[] = ["sim", "replay", "omnichat", "dgg", "gum"];
const FEED_KEY = "lab.stage.feed";

/**
 * Settings from the address, so a setup can be shared or repeated on another
 * browser or PC by a link ("Copy link to this setup" in Settings), e.g.
 * /preview/lab?bare=1&chat=off&feed=omnichat#stage
 *   feed=omnichat|dgg|sim|replay|gum   votes=real|simulated   simple=on|off   frame=on|off
 *   bare=1 (no site header) and chat=on|off (the chat column) are read in Site.tsx.
 * Read as the page loads, before Site.tsx tidies the address, and kept as if picked by hand.
 */
const ADDRESS = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
const onOff = (key: string) => (ADDRESS.get(key) === "on" ? true : ADDRESS.get(key) === "off" ? false : null);
const URL_SETTINGS = {
  feed: FEEDS.find((f) => f === ADDRESS.get("feed")) ?? null,
  votes: (["real", "simulated"] as const).find((v) => v === ADDRESS.get("votes")) ?? null,
  simple: onOff("simple"),
  frame: onOff("frame"),
};

function loadFeed(): Feed {
  if (URL_SETTINGS.feed) {
    try {
      localStorage.setItem(FEED_KEY, URL_SETTINGS.feed);
    } catch {}
    return URL_SETTINGS.feed;
  }
  try {
    const v = localStorage.getItem(FEED_KEY) as Feed | null;
    return v && FEEDS.includes(v) ? v : "omnichat";
  } catch {
    return "omnichat";
  }
}

/**
 * Where the show is, so a reload (F5, OBS refreshing its source, a crash, a
 * new build) comes back to the same award and scene instead of the first
 * award's title. Remembered per browser; older than RESUME_MS, the show
 * starts from the top.
 */
const SHOW_KEY = "lab.stage.show";
const RESUME_MS = 12 * 3600_000;
type ShowPosition = { at: number; award: string; scene: Scene; target: number; runoff: number | null; votes: "real" | "simulated" };
function loadPosition(): ShowPosition | null {
  try {
    const p = JSON.parse(localStorage.getItem(SHOW_KEY) ?? "null") as ShowPosition | null;
    if (!p || typeof p.award !== "string" || Date.now() - p.at > RESUME_MS) return null;
    if (!SCENES.some((x) => x.id === p.scene)) return null;
    return p;
  } catch {
    return null;
  }
}

/**
 * The presentation's big screen: chatters as their emotes, walking about,
 * hopping to the music, clapping when someone wins, beside a chat column.
 * Characters are plain DOM elements moved each frame, never React state, and
 * there are at most `max` of them; the busiest chat costs the same as a quiet
 * one. The chat column and the numbers update four times a second.
 */
export function Stage({
  realVotes = true,
  source,
  emotes,
  chatOpen,
  onChat,
  full,
  onFull,
}: {
  /** False for reviewers: simulated votes only (the real results are refused to them). */
  realVotes?: boolean;
  source: Source;
  emotes: string[];
  chatOpen: boolean;
  onChat: () => void;
  /** Full screen: the site's header hidden (Site.tsx), and the browser's own full screen where it allows. */
  full: boolean;
  onFull: (on: boolean) => void;
}) {
  const floor = useRef<HTMLDivElement>(null);
  const npcs = useRef(new Map<string, Npc>());
  // Live chat from destiny.gg, Kick and YouTube unless picked otherwise.
  const [feed, setFeedState] = useState<Feed>(loadFeed);
  const setFeed = (f: Feed) => {
    setFeedState(f);
    try {
      localStorage.setItem(FEED_KEY, f);
    } catch {}
  };
  const [rate, setRate] = useState(300);
  const [emoteShare, setEmoteShare] = useState(0.5);
  // Replaying real chat from one of its busiest moments, and how much faster.
  const [replayId, setReplayId] = useState<string>(REPLAYS[0].id);
  const [replaySpeed, setReplaySpeed] = useState(1);
  // Who's on stage, remembered per browser (the gear's settings).
  const [saved] = useState(loadCast);
  const [max, setMax] = useState(saved.max);
  const [names, setNames] = useState(saved.names);
  const [showSaid, setShowSaid] = useState(saved.showSaid);
  const [bubbles, setBubbles] = useState(saved.bubbles);
  /** When the last bubble from someone unverified went up, to keep them to about one a second. */
  const lastBubble = useRef(0);
  const [who, setWho] = useState(saved.who);
  const [stayMin, setStayMin] = useState(saved.stayMin);
  const [arrivalRate, setArrivalRate] = useState(saved.arrivals);
  const [whenFull, setWhenFull] = useState(saved.whenFull);
  const [flyShare, setFlyShare] = useState(saved.fly);
  const [moves, setMoves] = useState(saved.moves);
  /** Emotes drawn together with the ones beside them (GIGACHAD BLADE), from destiny.gg's emotes.css. */
  const combos = useRef(new Set<string>());
  useEffect(() => {
    fetch("/api/lab/emote-combos")
      .then((r) => (r.ok ? r.json() : []))
      .then((names: string[]) => (combos.current = new Set(names)))
      .catch(() => {});
  }, []);
  /** What someone's character shows: their whole message if it holds an emote that combines, else its last emote. */
  const shownEmote = (p: { emote: string | null; seq?: string[] }) =>
    p.seq && p.seq.some((e) => combos.current.has(e)) ? p.seq.join(" ") : p.emote;
  // What the chat window lets through (src/lab/chatFilter.ts), remembered per browser.
  const [filters, setFilters] = useState(loadFilters);
  const setFilter = <K extends keyof ChatFilters>(key: K, value: ChatFilters[K]) => setFilters((f) => ({ ...f, [key]: value }));
  useEffect(() => saveFilters(filters), [filters]);
  const bad = useMemo(() => badWords(filters.extraWords), [filters.extraWords]);
  const repeats = useRef(new RepeatGuard());
  const removals = useRef(new Removals());
  const feedRef = useRef<FeedHandle | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(CAST_KEY, JSON.stringify({ max, names, showSaid, who, stayMin, arrivals: arrivalRate, whenFull, fly: flyShare, bubbles, moves }));
    } catch {}
  }, [max, names, showSaid, who, stayMin, arrivalRate, whenFull, flyShare, bubbles, moves]);
  /** Who spoke lately: nick → when, their last emote, flair. Oldest first. */
  const roster = useRef(new Map<string, { at: number; emote: string | null; flair: string | null; platform?: string }>());
  /** What chat is spamming most: for someone who hasn't sent an emote. */
  const chatEmote = useRef("PEPE");
  /** What a chatter wears in place of a boxy picture emote: chat's top emote, or PEPE. */
  const safeEmote = () => (isBoxy(chatEmote.current) ? "PEPE" : chatEmote.current);
  // A picture found to be boxy after someone put it on: they change to a safe one.
  useEffect(
    () =>
      onBoxy((name) => {
        for (const npc of npcs.current.values()) {
          if (!npc.emote.split(" ").includes(name)) continue;
          if (npc.restore && isBoxy(npc.restore)) npc.restore = safeEmote();
          if (npc.beforeClip && isBoxy(npc.beforeClip)) npc.beforeClip = safeEmote();
          setEmote(npc, safeEmote());
        }
      }),
    [],
  );
  const [status, setStatus] = useState<FeedStatus>({ connected: false, note: "" });
  const [stats, setStats] = useState({ fps: 0, npcs: 0, perSecond: 0, emoteOnly: 0, ingestMs: 0, chatting: 0 });
  const [winner, setWinner] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const musicState = useMusic();
  // Full screen: the header goes (Site.tsx), and the browser's own full screen
  // is asked for too. That needs a click in this window, so from the pop-out
  // it's the header only. Leaving the browser's full screen (Esc) leaves ours.
  const inBrowserFull = useRef(false);
  const enterFull = () => {
    onFull(true);
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const leaveFull = () => {
    onFull(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };
  const fullRef = useRef(full);
  fullRef.current = full;
  useEffect(() => {
    const changed = () => {
      if (document.fullscreenElement) inBrowserFull.current = true;
      else if (inBrowserFull.current) {
        inBrowserFull.current = false;
        if (fullRef.current) onFull(false);
      }
    };
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, [onFull]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [playing, setPlaying] = useState<Clip | null>(null);
  /** The clip being raised away after it's closed. */
  const [raising, setRaising] = useState<Clip | null>(null);
  /** While a clip plays the cast holds still beside it: nobody new, no bubbles. */
  const clipOn = useRef(false);
  clipOn.current = !!playing;
  const clipBox = useRef<HTMLDivElement>(null);
  /** Where the chat, the camera slot, the scenes and clips sit (src/lab/StageLayout.tsx). */
  const screen = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState<Partial<Layout>>(loadLayout);
  const layout: Layout = { ...defaultLayout(chatOpen), ...moved };
  const [arranging, setArranging] = useState(false);
  const moveBox = (box: Box) => (r: Layout[Box]) =>
    setMoved((l) => {
      const next = { ...l, [box]: r };
      saveLayout(next);
      return next;
    });
  const resetLayout = () => {
    saveLayout(null);
    setMoved({});
  };
  const [frameOn, setFrameOn] = useState(loadFrame);
  useEffect(() => {
    try {
      localStorage.setItem(FRAME_KEY, frameOn ? "on" : "off");
    } catch {}
  }, [frameOn]);
  // The characters walk beside the chat column when it runs down a side of
  // the screen; behind the camera slot is fine (his camera covers it anyway).
  const chatRect = layout.chat;
  const floorLeft = chatOpen && chatRect.x <= 0.02 ? chatRect.x + chatRect.w : 0;
  const floorRight = chatOpen && chatRect.x + chatRect.w >= 0.98 && floorLeft === 0 ? chatRect.x : 1;
  /** Every award with results; `show` is the ones presented. */
  const [loaded, setShow] = useState<ShowAward[] | null>(null);
  /**
   * DGGer's wildcards and groups in the show, before the final. Off at
   * first, so DGGer is presented by its final only; remembered per browser.
   */
  const [earlier, setEarlierState] = useState(() => {
    try {
      return localStorage.getItem(EARLIER_KEY) === "on";
    } catch {
      return false;
    }
  });
  const presented = (all: ShowAward[], withEarlier: boolean) => (withEarlier ? all : splitEarlierRounds(all).main);
  const show = useMemo(() => loaded && presented(loaded, earlier), [loaded, earlier]);
  /** Whether there are earlier rounds to show or hide: the final has results, and so do they. */
  const hasEarlier = !!loaded && splitEarlierRounds(loaded).earlier.length > 0;
  /** Real votes, or simulated ones (as on the results preview); simulated while there are none. */
  const [votes, setVotesAny] = useState<"real" | "simulated" | null>(null);
  const setVotes = (v: "real" | "simulated") => setVotesAny(realVotes ? v : "simulated");
  /** Where the show was before this page loaded (cleared once it's back there). */
  const resume = useRef(loadPosition());
  /** Why the awards aren't on yet, while loading them keeps failing. */
  const [loadNote, setLoadNote] = useState<string | null>(null);
  const tryingAgain = (ms: number) => setLoadNote(`Couldn't load the awards. Trying again in ${Math.round(ms / 1000)} s…`);
  useEffect(() => {
    if (!realVotes) return setVotes("simulated");
    const asked = URL_SETTINGS.votes;
    if (asked) return setVotes(asked);
    if (resume.current) return setVotes(resume.current.votes);
    // Real or simulated by whether anyone has voted. A failed answer is tried
    // again: taking it for "no votes" would put simulated results on stream.
    let live = true;
    retry(loadResults, { stop: () => !live, onWait: (ms) => live && tryingAgain(ms) })
      .then((real) => live && setVotes(real.some((a) => a.total > 0) ? "real" : "simulated"))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!votes) return;
    let live = true;
    retry(() => (votes === "real" ? loadResults() : simulatedResults()).then(loadShow), { stop: () => !live, onWait: (ms) => live && tryingAgain(ms) })
      .then((s) => {
        if (!live) return;
        setLoadNote(null);
        setShow(s);
        setAwardIndex((i) => Math.max(0, Math.min(i, presented(s, earlierNow.current).length - 1)));
        setRun((r) => r + 1);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [votes]);
  const earlierNow = useRef(earlier);
  earlierNow.current = earlier;
  const [awardIndex, setAwardIndex] = useState(0);
  const [scene, setScene] = useState<Scene>("title");
  /** Results scene: how many rows to reveal, and a counter to start the board over. */
  const [target, setTarget] = useState(0);
  const [run, setRun] = useState(0);
  const [revealed, setRevealed] = useState(false);
  /** The board starts finished: the announcer video has shown who won. */
  const [instant, setInstant] = useState(false);
  /** Simple controls (StageControls): the reveal and the runoff play by themselves. Remembered per browser; on at first. */
  const [simple, setSimpleState] = useState(() => {
    if (URL_SETTINGS.simple !== null) {
      try {
        localStorage.setItem("lab.stage.simple", URL_SETTINGS.simple ? "on" : "off");
      } catch {}
      return URL_SETTINGS.simple;
    }
    try {
      return localStorage.getItem("lab.stage.simple") !== "off";
    } catch {
      return true;
    }
  });
  const setSimple = (on: boolean) => {
    setSimpleState(on);
    try {
      localStorage.setItem("lab.stage.simple", on ? "on" : "off");
    } catch {}
  };
  const simpleNow = useRef(simple);
  simpleNow.current = simple;
  /** Simple controls: the runoff stepped by hand instead. */
  const [breakdown, setBreakdown] = useState(false);
  /** The runoff's round on show (null: the board), and whether the board before it is all in. */
  const [runoffRound, setRunoffRound] = useState<number | null>(null);
  const [boardDone, setBoardDone] = useState(false);
  const award = show?.[awardIndex] ?? null;
  const sceneBox = useRef<HTMLDivElement>(null);
  const sceneNow = useRef(scene);
  sceneNow.current = scene;
  const [bursts, fire] = useBursts();
  const settings = useRef({ replaySpeed, rate, emoteShare, max, names, showSaid, who, stayMin, arrivals: arrivalRate, whenFull, filters, bad, flyShare, bubbles, moves });
  settings.current = { replaySpeed, rate, emoteShare, max, names, showSaid, who, stayMin, arrivals: arrivalRate, whenFull, filters, bad, flyShare, bubbles, moves };
  /** The nominees' destiny.gg usernames, for the simulator to chat as now and then. */
  const nomineeNames = useRef<string[]>([]);
  nomineeNames.current = (show ?? []).flatMap((a) => a.nominees.flatMap((n) => (n.chatName ? [n.chatName] : [])));
  const fps = useRef({ frames: 0, since: performance.now(), value: 0 });
  const clapUntil = useRef(0);
  const lineId = useRef(0);
  /** Arrival allowance, refilled over time (a token bucket). */
  const arrivals = useRef({ tokens: 4, at: performance.now() });
  /** The chat line of the combo still running, to count it up in place. */
  const liveCombo = useRef<{ id: number; emote: string } | null>(null);

  const spawn = useCallback((nick: string, asked: string, flair: string | null, platform?: string) => {
    const emote = isBoxy(asked) ? safeEmote() : asked;
    const box = floor.current!;
    const el = document.createElement("div");
    el.className = "absolute left-0 top-0 flex flex-col items-center will-change-transform";
    const bubble = document.createElement("div");
    // Floats above the character, so showing it doesn't move the emote.
    bubble.className = "cozy-panel pointer-events-none absolute bottom-full left-1/2 mb-1 hidden w-max max-w-52 -translate-x-1/2 px-3 py-1.5 text-xs font-bold";
    const label = document.createElement("span");
    // The name in its own span: a tier-5 name is a rainbow drawn through the
    // letters (lab.css), which the label's own background would cover.
    label.className = "nick mb-0.5 whitespace-nowrap rounded-full px-1.5 text-[11px]";
    label.style.background = "color-mix(in oklab, var(--panel) 75%, transparent)";
    if (platform) {
      const mark = document.createElement("span");
      mark.className = `platform-mark ${platform}`;
      mark.textContent = PLATFORM_MARK[platform] ?? platform.slice(0, 2).toUpperCase();
      label.append(mark);
    }
    const name = document.createElement("span");
    name.className = nickClass(flair);
    name.textContent = nick;
    label.append(name);
    const { wrap } = emoteElement(emote);
    // Some fly, under a propeller hat on their head.
    const fly = Math.random() < settings.current.flyShare;
    let hat: HTMLImageElement | null = null;
    if (fly) {
      hat = document.createElement("img");
      hat.src = "/Media/propeller-hat.gif";
      // A failed load is tried once more, a few seconds later.
      hat.addEventListener("error", () => setTimeout(() => hat && (hat.src = "/Media/propeller-hat.gif?retry=1"), 3000), { once: true });
      hat.alt = "";
      hat.className = "relative z-10 -mb-1.5 block h-[15px] w-[32px] max-w-none";
      hat.style.imageRendering = "pixelated";
      if (emote.split(" ").some((e) => HATTED.has(e))) hat.style.visibility = "hidden";
      el.append(bubble, label, hat, wrap);
    } else el.append(bubble, label, wrap);
    box.append(el);
    el.style.opacity = "0";
    // In from the left or the right edge, walking (or flying) onto the stage.
    const fromLeft = Math.random() < 0.5;
    const width = box.clientWidth;
    const lane = Math.random();
    const npc: Npc = {
      el,
      wrap,
      bubble,
      fly,
      hat,
      alt: Math.random(),
      phase: Math.random() * Math.PI * 2,
      side: fromLeft ? "left" : "right",
      nick,
      emote,
      x: fromLeft ? -50 : box.clientWidth + 10,
      depth: lane,
      home: lane,
      roll: Math.random(),
      vx: (fromLeft ? 1 : -1) * (70 + Math.random() * 40),
      targetX: 40 + Math.random() * Math.max(40, width - 120),
      bornAt: performance.now(),
      ...standing(performance.now()),
      opacity: 0,
      entering: true,
      leaving: false,
      lastSeen: performance.now(),
      bubbleUntil: 0,
      clapUntil: 0,
      restore: emote,
      w: 0,
      h: 0,
    };
    npcs.current.set(nick, npc);
    return npc;
  }, []);

  /** Walk off towards the nearest edge, fading; the frame loop removes it. */
  const leave = useCallback((npc: Npc) => {
    if (npc.leaving) return;
    npc.leaving = true;
    npc.entering = false;
    const width = floor.current?.clientWidth ?? 0;
    npc.vx = (npc.x < width / 2 ? -1 : 1) * 130;
    // Its nick is free again at once, so a returning chatter gets a new character.
    npcs.current.delete(npc.nick);
    leavingNpcs.current.add(npc);
  }, []);
  const leavingNpcs = useRef(new Set<Npc>());

  const onSummary = useCallback(
    (summary: ChatSummary, feedStatus: FeedStatus) => {
      setStatus(feedStatus);
      addEmotePictures(summary.pictures);
      const now = performance.now();
      const all = npcs.current;
      const set = settings.current;
      const stayMs = set.stayMin * 60_000;
      const bucket = arrivals.current;
      bucket.tokens = Math.min(4, bucket.tokens + ((now - bucket.at) / 1000) * set.arrivals);
      bucket.at = now;
      if (summary.top[0]) chatEmote.current = summary.top[0][0];
      const f = set.filters;
      const takenDown = f.removed !== "nothing";

      // Moderators muted, banned or deleted: their lines come down (or read
      // <censored>), and so does a speech bubble of theirs.
      if (summary.removed) {
        removals.current.add(summary.removed, Date.now());
        if (takenDown) {
          const gone = (l: Line) => l.kind !== "combo" && !(l.kind === "said" && l.censored) && removals.current.has({ nick: l.nick, platform: l.platform, msgId: l.msgId });
          setLines((ls) =>
            f.removed === "remove"
              ? ls.filter((l) => !gone(l))
              : ls.map((l) => (gone(l) && l.kind !== "combo" ? { ...l, kind: "said" as const, text: "<censored>", emotes: undefined, censored: true } : l)),
          );
          for (const r of summary.removed.nicks) {
            const npc = all.get(r.nick);
            if (npc) {
              npc.bubble.classList.add("hidden");
              npc.bubbleUntil = 0;
            }
          }
        }
      }
      const allowed = (l: { nick: string; platform?: string; id?: string }) =>
        !takenDown || !removals.current.has({ nick: l.nick, platform: l.platform, msgId: l.id });
      /** Someone's words through the filters, or null to leave them out. */
      const words = (nick: string, text: string, emotes?: Record<string, string>) => {
        const clean = cleanMessage(text, emotes, f, set.bad);
        if (!clean || (f.repeats && repeats.current.isRepeat(clean, Date.now(), nick))) return null;
        return clean;
      };

      // The roster, as dgg-radio keeps it: who spoke within the last few
      // minutes, most recent last, with the last emote they used. With
      // "everyone", any message counts; otherwise only emote-only ones.
      const heard: { nick: string; emote: string | null; flair: string | null; platform?: string }[] =
        set.who === "everyone" ? (summary.speakers ?? []) : summary.events;
      const book = roster.current;
      for (const p of [...heard, ...summary.said.map((x) => ({ nick: x.nick, emote: null, flair: x.flair, platform: x.platform }))]) {
        const known = book.get(p.nick);
        book.delete(p.nick);
        book.set(p.nick, {
          at: now,
          emote: shownEmote(p) ?? known?.emote ?? null,
          flair: p.flair ?? known?.flair ?? null,
          platform: p.platform ?? known?.platform,
        });
      }
      for (const [nick, r] of book) {
        if (now - r.at <= stayMs) break; // the rest are more recent
        book.delete(nick);
      }

      // Those on stage: a new emote if they sent one, a hop, and still here.
      for (const p of heard) {
        const npc = all.get(p.nick);
        if (!npc) continue;
        const shown = shownEmote(p);
        if (shown && clipOn.current) {
          // A clip is on: still the fish, with this for after.
          npc.beforeClip = shown;
        } else if (shown) {
          // During a winner moment everyone claps; they go back to this after.
          setEmote(npc, npc.clapUntil > now ? "Klappa" : shown);
          if (npc.clapUntil > now) npc.restore = shown;
          if (!npc.entering && !clipOn.current) jump(npc, now, 0.6, Math.random() * 60);
        }
        npc.lastSeen = now;
      }

      // Newcomers, most recent first, paced. While a clip plays, nobody new.
      // A full stage keeps who's there (dgg-radio's way: people stay until
      // they go quiet), or swaps out the quietest, if set to.
      if (!clipOn.current && bucket.tokens >= 1) {
        const waiting = [...book].reverse();
        for (const [nick, r] of waiting) {
          if (bucket.tokens < 1) break;
          if (all.has(nick)) continue;
          if (all.size >= set.max) {
            if (set.whenFull !== "swap") break;
            let quietest: Npc | null = null;
            for (const n of all.values()) {
              if (n.entering || now - n.bornAt < MIN_STAY_MS) continue;
              if (!quietest || n.lastSeen < quietest.lastSeen) quietest = n;
            }
            if (!quietest || quietest.lastSeen >= r.at) break;
            leave(quietest);
          }
          bucket.tokens -= 1;
          const npc = spawn(nick, r.emote ?? chatEmote.current, r.flair, r.platform);
          npc.lastSeen = r.at;
          if (clapUntil.current > now) {
            npc.clapUntil = clapUntil.current;
            npc.restore = npc.emote;
            setEmote(npc, "Klappa");
          }
        }
      }
      // Verified people's words: filtered, but never held back as repeats.
      const verifiedSaid = summary.said.filter(allowed).flatMap((s) => {
        const text = cleanMessage(s.text, s.emotes, f, set.bad);
        return text ? [{ ...s, text }] : [];
      });
      const said = set.showSaid ? verifiedSaid : [];
      // Speech bubbles for them (none over a clip).
      if (!clipOn.current && set.bubbles !== "off") for (const s of verifiedSaid) {
        // Words only: the emote shows on the character below.
        const bubbleText = withoutEmotes(s.text, s.emotes);
        if (!bubbleText) continue;
        // A verified message gets a character too, within the same limits.
        let npc = all.get(s.nick);
        if (!npc) {
          if (bucket.tokens < 1 || all.size >= set.max) continue;
          bucket.tokens -= 1;
          npc = spawn(s.nick, "PepoG", s.flair, s.platform);
        }
        npc.bubble.textContent = bubbleText;
        npc.bubble.classList.remove("hidden");
        npc.bubbleUntil = now + 5000;
        npc.lastSeen = now;
      }
      // The chat column: a few of this window's characters, a couple of
      // people's messages (if set), and what verified people said, newest at
      // the bottom.
      const talk: Line[] = [];
      if (f.words) {
        for (const l of summary.lines ?? []) {
          if (talk.length >= WORD_LINES) break;
          if (!allowed(l)) continue;
          const text = words(l.nick, l.text, l.emotes);
          if (text) talk.push({ id: lineId.current++, kind: "said", nick: l.nick, flair: l.flair, platform: l.platform, msgId: l.id, text, emotes: l.emotes });
        }
      }
      // Anyone's words in a bubble, if set: about one a second, over someone
      // already on stage without one, from what passed the chat window's filters.
      if (set.bubbles === "anyone" && !clipOn.current && now - lastBubble.current > 1000) {
        for (const l of summary.lines ?? []) {
          const npc = all.get(l.nick);
          if (!npc || npc.leaving || npc.bubbleUntil || !allowed(l)) continue;
          const clean = cleanMessage(l.text, l.emotes, f, set.bad);
          const text = clean && withoutEmotes(clean, l.emotes);
          if (!text) continue;
          npc.bubble.textContent = text;
          npc.bubble.classList.remove("hidden");
          npc.bubbleUntil = now + 4000;
          lastBubble.current = now;
          break;
        }
      }
      const added: Line[] = [
        ...summary.events
          .filter((e) => allowed(e))
          .slice(0, 2)
          .map((e) => ({ id: lineId.current++, kind: "emote" as const, nick: e.nick, flair: e.flair, platform: e.platform, emote: e.emote, seq: e.seq })),
        ...talk,
        ...said.map((s) => ({
          id: lineId.current++,
          kind: "said" as const,
          nick: s.nick,
          flair: s.flair,
          platform: s.platform,
          msgId: s.id,
          text: s.text,
          emotes: s.emotes,
          verified: true,
        })),
      ];
      // Combos as their own lines, as chat shows them: one that's still going
      // counts up in place; one that ended in between gets its final count.
      const counts = new Map<number, number>();
      for (const e of summary.ended) {
        if (liveCombo.current?.emote === e.emote) {
          counts.set(liveCombo.current.id, e.count);
          liveCombo.current = null;
        } else added.push({ id: lineId.current++, kind: "combo", emote: e.emote, count: e.count });
      }
      if (summary.combo) {
        if (liveCombo.current?.emote === summary.combo.emote) counts.set(liveCombo.current.id, summary.combo.count);
        else {
          const id = lineId.current++;
          liveCombo.current = { id, emote: summary.combo.emote };
          added.push({ id, kind: "combo", emote: summary.combo.emote, count: summary.combo.count });
        }
      } else liveCombo.current = null;
      if (added.length > 0 || counts.size > 0) {
        setLines((l) =>
          [...l.map((line) => (line.kind === "combo" && counts.has(line.id) ? { ...line, count: counts.get(line.id)! } : line)), ...added].slice(-60),
        );
      }
      // Everyone on the combo's emote jumps with it.
      if (summary.combo && summary.combo.count >= 3 && !clipOn.current) {
        for (const n of all.values()) if (n.emote === summary.combo.emote && !n.entering) jump(n, now, 1.3, Math.random() * 80);
      }
      // Characters walk off once they've been quiet for the stay time.
      if (!clipOn.current) for (const n of [...all.values()]) if (now - n.lastSeen > stayMs) leave(n);
      // Over the limit (it was lowered): the quietest go, a few at a time.
      if (all.size > settings.current.max && !clipOn.current) {
        const quiet = [...all.values()].filter((n) => !n.entering).sort((a, b) => a.lastSeen - b.lastSeen);
        for (const n of quiet.slice(0, Math.min(6, all.size - settings.current.max))) leave(n);
      }
      setStats((s) => ({
        fps: fps.current.value,
        npcs: all.size,
        perSecond: Math.round(s.perSecond * 0.7 + summary.messages * 4 * 0.3),
        emoteOnly: Math.round(s.emoteOnly * 0.7 + summary.emoteOnly * 4 * 0.3),
        chatting: book.size,
        ingestMs: feedStatus.ingestMs ?? 0,
      }));
    },
    [leave, spawn],
  );

  useEffect(() => {
    let handle: FeedHandle | null = null;
    if (feed === "replay") {
      if (emotes.length > 0) handle = replayFeed(replayId, () => settings.current.replaySpeed, emotes, onSummary);
    } else if (feed !== "sim") handle = liveFeed(onSummary, feed);
    else if (emotes.length > 0) {
      handle = simulatedFeed(emotes, () => settings.current.rate, () => settings.current.emoteShare, onSummary, () => nomineeNames.current);
    }
    feedRef.current = handle;
    return () => {
      handle?.stop();
      if (feedRef.current === handle) feedRef.current = null;
    };
  }, [feed, replayId, emotes, onSummary]);

  // Beside the winner: their last few messages in chat (asked for every few
  // seconds while the scene is up, through the chat window's filters), or the
  // line typed for them in the admin page, as set.
  const [winnerSaid, setWinnerSaid] = useState<WinnerWords | null>(null);
  const winnerBubble = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setWinnerSaid(null);
    if (scene !== "winner" || !award || filters.winnerWords === "off") return;
    const { nominee } = winningNominee(award);
    if (!nominee) return;
    if (filters.winnerWords === "line") {
      if (nominee.winnerLine) setWinnerSaid({ name: nominee.chatName ?? nominee.title, emote: nominee.emote, lines: [{ text: nominee.winnerLine }] });
      return;
    }
    const name = nominee.chatName;
    if (!name) return;
    let alive = true;
    const ask = async () => {
      const got = (await feedRef.current?.recent([name]))?.[name] ?? [];
      if (!alive) return;
      const { filters: f, bad: b } = settings.current;
      const shown = got
        .filter((r) => f.removed === "nothing" || !removals.current.has({ nick: name, platform: r.platform, msgId: r.id }))
        .flatMap((r) => {
          // Long ones are cut, not left out: it's their moment.
          const text = cleanMessage(r.text, r.emotes, { ...f, long: false }, b);
          return text ? [{ text: text.length > LONG_AT ? `${text.slice(0, LONG_AT)}…` : text, emotes: r.emotes }] : [];
        })
        // The same line twice in a row shows once.
        .filter((l, i, all) => i === 0 || l.text !== all[i - 1]!.text);
      const used = [...got].reverse().flatMap((r) => Object.values(r.emotes ?? {}));
      setWinnerSaid(shown.length ? { name, emote: nominee.emote ?? used[0] ?? null, lines: shown } : null);
    };
    ask();
    const timer = setInterval(ask, 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [scene, award, filters.winnerWords, feed]);

  // Everyone walks off and the chat clears when switching feeds.
  useEffect(() => {
    for (const n of [...npcs.current.values()]) leave(n);
    roster.current.clear();
    setLines([]);
  }, [feed, leave]);

  // Keep the chat column scrolled to the newest line.
  const chat = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chat.current?.scrollTo({ top: chat.current.scrollHeight });
  }, [lines]);

  const sourceRef = useRef(source);
  sourceRef.current = source;
  const onFrame = useCallback((levels: Record<Source, Levels>, dt: number) => {
    const box = floor.current;
    if (!box) return;
    const f = fps.current;
    f.frames++;
    const now = performance.now();
    if (now - f.since > 1000) {
      f.value = Math.round((f.frames * 1000) / (now - f.since));
      f.frames = 0;
      f.since = now;
    }
    const music = levels[sourceRef.current];
    const width = box.clientWidth;
    const height = box.clientHeight;
    const showNames = settings.current.names;
    const everyone = [...npcs.current.values(), ...leavingNpcs.current];
    const still = clipOn.current;
    // The scene's box (not the title's), measured each frame so it follows its
    // size and the chat column opening or closing. Offsets ignore the
    // lowering animation's transform, so this is where it ends up.
    const middle = !still && sceneNow.current !== "title" ? sceneBox.current : null;
    const keep = middle ? boxOnFloor(middle, box) : null;
    // The floor runs from the horizon to near the bottom.
    const top = height * 0.42;
    const depthRange = Math.max(40, height - 70 - top);
    // A panel (a scene, or a clip) leaves only narrow strips beside it in the
    // rows it covers. So the crowd spreads by free space, not by height: of
    // those whose lane is in those rows, only the share the strips' width is
    // of the floor's stays, and the rest step down into the open rows below,
    // keeping their order. They go back to their own lane when it lifts.
    const panel = still ? (clipOn.current && clipBox.current ? boxOnFloor(clipBox.current, box) : null) : keep;
    const cut = panel ? Math.min(1, Math.max(0, (panel.bottom + 36 - top) / depthRange)) : 0;
    const stays = panel ? Math.max(0, width - (panel.right - panel.left) - 60) / Math.max(1, width) : 1;
    // The sky: strips beside whatever's in the middle (the scene, its title, a
    // clip, and the winner's bubble), from near the top down to the horizon.
    const skyTop = 46;
    // A little below the horizon, so they use the sky down to the hilltop.
    const skyBottom = top + 40;
    const middleBox = still ? panel : sceneBox.current ? boxOnFloor(sceneBox.current, box) : null;
    let mid = middleBox ? { left: middleBox.left, right: middleBox.right } : null;
    if (mid && winnerBubble.current) {
      const b = boxOnFloor(winnerBubble.current, box);
      mid = { left: Math.min(mid.left, b.left), right: Math.max(mid.right, b.right) };
    }
    const strips = {
      left: mid ? { from: 4, to: mid.left - 24 } : { from: 4, to: width / 2 - 20 },
      right: mid ? { from: mid.right + 24, to: width - 4 } : { from: width / 2 + 20, to: width - 4 },
    };
    const roomy = (side: "left" | "right") => strips[side].to - strips[side].from >= MIN_STRIP && skyBottom - skyTop > 60;
    for (const n of everyone) {
      // A flyer whose side has no room crosses to the other; with none, it lands.
      if (n.fly && !roomy(n.side) && roomy(n.side === "left" ? "right" : "left")) n.side = n.side === "left" ? "right" : "left";
      const airborne = n.fly && roomy(n.side);
      if (airborne) {
        if (!n.w) {
          n.w = n.el.offsetWidth;
          n.h = n.el.offsetHeight;
        }
        const strip = strips[n.side];
        const lo = strip.from;
        const hi = Math.max(lo, strip.to - n.w * 0.8);
        if (!n.entering && !n.leaving && !still) dance(n, now, settings.current.moves, music.downbeat, music.beat);
        if (n.leaving) n.x += n.vx * dt;
        else if (still) {
          // A clip: hover in place, out of its way.
          n.x += (Math.min(hi, Math.max(lo, n.x)) - n.x) * Math.min(1, dt * 3);
        } else if (n.entering) {
          n.targetX = Math.min(hi, Math.max(lo, n.targetX));
          n.x += n.vx * dt;
          if ((n.vx > 0 && n.x >= n.targetX) || (n.vx < 0 && n.x <= n.targetX)) {
            n.entering = false;
            n.vx = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 20);
          }
        } else if (n.x < lo - 2 || n.x > hi + 2) {
          // The scene moved or grew: drift back into the strip.
          n.x += (Math.min(hi, Math.max(lo, n.x)) - n.x) * Math.min(1, dt * 2);
        } else {
          n.x += n.vx * dt;
          if (n.x < lo || n.x > hi) {
            n.vx = -n.vx;
            n.x = Math.min(hi, Math.max(lo, n.x));
          }
        }
        n.opacity = n.leaving ? n.opacity - dt * 1.2 : Math.min(1, n.opacity + dt * 2.5);
        if (n.leaving && (n.opacity <= 0 || n.x < -80 || n.x > width + 40)) {
          n.el.remove();
          leavingNpcs.current.delete(n);
          continue;
        }
        // Hovering: a slow rise and fall, and a little lift when they jump.
        const y = skyTop + n.alt * (skyBottom - skyTop) + Math.sin(now / 700 + n.phase) * 6 - lift(n, now) * 12;
        n.el.style.transform = `translate3d(${n.x}px, ${y}px, 0) scale(0.8)`;
        n.el.style.opacity = String(Math.max(0, n.opacity));
        n.el.style.zIndex = "0";
      } else {
      const lane = panel && cut > 0 && cut < 0.9 && n.home < cut && n.roll > stays ? cut + (n.home / cut) * (1 - cut) : n.home;
      n.depth += (lane - n.depth) * Math.min(1, dt * 1.5);
      const ground = top + n.depth * depthRange;
      // The music, by the setting (`dance`).
      if (!n.entering && !n.leaving && !still) dance(n, now, settings.current.moves, music.downbeat, music.beat);
      const was = n.x;
      n.x += n.vx * dt;
      // Behind the scene's box is out of bounds for anyone in a row it covers:
      // they roam beside it, or anywhere in the rows below it.
      // Its drawn box: scaled about its centre, and up to a hop's height above.
      if (keep && !n.w) {
        n.w = n.el.offsetWidth;
        n.h = n.el.offsetHeight;
      }
      const scale = 0.7 + n.depth * 0.6;
      const drawnTop = ground + (n.h * (1 - scale)) / 2 - 32;
      if (keep && !n.leaving && drawnTop < keep.bottom + 4) {
        const inset = (n.w * (1 - scale)) / 2;
        const band = (x: number) => x + inset + n.w * scale > keep.left - 6 && x + inset < keep.right + 6;
        if (n.entering) {
          // Newcomers stay on the side they came in from, so none crosses behind it.
          const fromLeft = n.vx > 0;
          const wrongSide = fromLeft ? n.targetX > keep.left : n.targetX < keep.right;
          if (wrongSide || band(n.targetX)) n.targetX = sideSpot(fromLeft, keep, width, n.w || 44);
        } else if (n.parkX === undefined && band(n.x)) {
          if (band(was)) {
            // Already behind it (it just arrived): walk out to the nearer side.
            n.parkX = sideSpot(n.x + 20 < (keep.left + keep.right) / 2, keep, width, n.w || 44);
            n.vx = (n.parkX >= n.x ? 1 : -1) * 150;
          } else {
            // Wandering into it: turn back.
            n.x = was;
            n.vx = -n.vx;
          }
        }
      }
      if (n.parkX !== undefined) {
        // Walking to a spot beside the clip or the scene; for a clip they sit
        // still there, otherwise they go back to wandering.
        if ((n.vx >= 0 && n.x >= n.parkX) || (n.vx <= 0 && n.x <= n.parkX)) {
          n.x = n.parkX;
          if (still) n.vx = 0;
          else {
            n.parkX = undefined;
            n.vx = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 22);
          }
        }
      } else if (n.entering) {
        // Walk to their spot, then slow to a wander.
        if ((n.vx > 0 && n.x >= n.targetX) || (n.vx < 0 && n.x <= n.targetX)) {
          n.entering = false;
          n.vx = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 22);
        }
      } else if (!n.leaving && (n.x < 0 || n.x > width - 40)) {
        n.vx = -n.vx;
        n.x = Math.max(0, Math.min(width - 40, n.x));
      }
      n.opacity = n.leaving ? n.opacity - dt * 1.2 : Math.min(1, n.opacity + dt * 2.5);
      if (n.leaving && (n.opacity <= 0 || n.x < -80 || n.x > width + 40)) {
        n.el.remove();
        leavingNpcs.current.delete(n);
        continue;
      }
      // Just walking: a small step bounce while they move.
      const step = settings.current.moves === "walk" && !still && Math.abs(n.vx) > 4 ? Math.abs(Math.sin(now / 160 + n.phase)) * 3 : 0;
      // On the grass: back row higher and smaller, front row lower and bigger.
      const y = ground - lift(n, now) * 24 - step;
      // Landing squashes a little.
      const sq = squash(n, now);
      n.el.style.transform = `translate3d(${n.x}px, ${y}px, 0) scale(${scale * (1 + sq * 0.04)}, ${scale * (1 - sq * 0.06)})`;
      n.el.style.opacity = String(Math.max(0, n.opacity));
      n.el.style.zIndex = String(Math.round(n.depth * 100));
      }
      (n.el.children[1] as HTMLElement).style.display = showNames ? "" : "none";
      if (n.bubbleUntil && now > n.bubbleUntil) {
        n.bubble.classList.add("hidden");
        n.bubbleUntil = 0;
      }
      if (n.clapUntil && now > n.clapUntil) {
        n.clapUntil = 0;
        setEmote(n, n.restore);
      }
    }
  }, []);
  useFrame(onFrame);

  // A clip lowers in: everyone walks out of its way, left or right, and sits
  // still there until it's gone. (Scenes are kept clear in the frame loop.)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      // Everyone is the MMMM fish while a clip plays, and themselves again after.
      for (const n of npcs.current.values()) {
        if (playing && n.beforeClip === undefined) {
          n.beforeClip = n.emote;
          setEmote(n, "MMMM");
        } else if (!playing && n.beforeClip !== undefined) {
          setEmote(n, n.beforeClip);
          n.beforeClip = undefined;
        }
      }
      const box = floor.current;
      const middle = playing ? clipBox.current : null;
      if (!box || !middle) {
        for (const n of npcs.current.values()) {
          if (n.parkX === undefined) continue;
          n.parkX = undefined;
          n.vx = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 22);
        }
        return;
      }
      const keep = boxOnFloor(middle, box);
      for (const n of npcs.current.values()) {
        const x = sideSpot(n.x + 20 < (keep.left + keep.right) / 2, keep, box.clientWidth, n.w || 44);
        n.entering = false;
        n.parkX = x;
        n.vx = (x >= n.x ? 1 : -1) * 260;
        n.bubble.classList.add("hidden");
        n.bubbleUntil = 0;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  /** The announcer video on show, and how many rows its award reveals once it's over. */
  const announcing = useRef<{ clip: Clip; rows: number } | null>(null);
  // Read from a ref: the end-of-clip timer may fire after it was closed by hand.
  const closeClip = () => {
    const clip = playingRef.current;
    if (!clip) return;
    // The announcement is over (or closed): on to the winner (rinlux). The
    // board is still there, finished, going back from the winner.
    const announced = announcing.current?.clip === clip;
    announcing.current = null;
    if (announced) setTimeout(() => toWinner.current(), 0);
    playingRef.current = null;
    setRaising(clip);
    setPlaying(null);
    setTimeout(() => setRaising(null), 650);
  };
  const shownClip = playing ?? raising;

  const winnerTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** Ends a cheer early: the banner goes back and everyone stops clapping. */
  const endCheer = () => {
    for (const t of winnerTimers.current) clearTimeout(t);
    winnerTimers.current = [];
    setWinner(null);
    clapUntil.current = 0;
    for (const n of npcs.current.values()) {
      if (!n.clapUntil) continue;
      n.clapUntil = 0;
      setEmote(n, n.restore);
    }
  };
  const winnerMoment = (name: string) => {
    for (const t of winnerTimers.current) clearTimeout(t);
    setWinner(name);
    const until = performance.now() + 4000;
    clapUntil.current = until;
    for (const n of npcs.current.values()) {
      if (!n.clapUntil) n.restore = n.emote;
      setEmote(n, "Klappa");
      n.clapUntil = until;
      if (!n.entering) jump(n, performance.now(), 1, Math.random() * 120);
    }
    winnerTimers.current = [setTimeout(() => setWinner(null), 4000)];
  };
  const winnerOf = (a: ShowAward) =>
    (a.results.find((r) => r.isWinner) ?? [...a.results].sort((x, y) => y.count - x.count)[0])?.title ?? "";
  const sceneAt = SCENES.findIndex((x) => x.id === scene);

  /** Moves between scenes; past the winner is the next award's title. */
  /** After an announcement: the winner of the award on show. Read from a ref, so it's the latest. */
  const toWinner = useRef(() => {});
  // A showcase (Bonus memes) has no winner: after its video it stays.
  toWinner.current = () => {
    if (!show?.[awardIndex]?.showcase) goTo(awardIndex, "winner");
  };
  const goTo = (index: number, next: Scene, backwards = false) => {
    if (!show?.length) return;
    const i = (index + show.length) % show.length;
    announcing.current = null;
    closeClip();
    // Coming back from the winner, the board is shown finished, all at once.
    setInstant(backwards);
    setBreakdown(false);
    endCheer();
    setAwardIndex(i);
    setScene(next);
    if (next === "results" && isRecap(show[i]!)) {
      // The recap: `target` is the entry on show; coming back, the last one.
      setTarget(backwards ? Math.max(0, show[i]!.nominees.length - 1) : 0);
    } else if (next === "results") {
      setTarget(backwards ? boardOf(show[i]!).award.results.length : 0);
      setRevealed(backwards);
      setBoardDone(backwards);
      setRunoffRound(null);
      setRun((r) => r + 1);
      // An award with an announcer video: it plays first, once the board is lowered in.
      if (!backwards && show[i]!.announcer) {
        const t = setTimeout(() => announce(show[i]!), 900);
        winnerTimers.current.push(t);
      } else if (!backwards && simpleNow.current) {
        // Simple controls: the reveal runs by itself, last place up.
        const rows = boardOf(show[i]!).award.results.length;
        const t = setTimeout(() => setTarget(rows), 900);
        winnerTimers.current.push(t);
      }
    }
    if (next === "winner") {
      const t = setTimeout(() => winnerMoment(winnerOf(show[i]!)), 700);
      winnerTimers.current.push(t);
    }
  };
  /** Plays the award's announcer video over its results. */
  const announce = (a: ShowAward) => {
    if (!a.announcer) return;
    announcing.current = { clip: a.announcer, rows: boardOf(a).award.results.length };
    setPlaying(a.announcer);
  };
  /** Back into the award before: its winner, or a showcase's last scene. */
  const goBefore = () => {
    const before = show?.[(awardIndex - 1 + show.length) % show.length];
    goTo(awardIndex - 1, before?.showcase ? "results" : "winner", true);
  };
  const step = (by: 1 | -1) => {
    // The recap: its title, then its entries one by one, then the next award.
    if (award && isRecap(award) && scene === "results") {
      const to = target + by;
      if (to < 0) return goTo(awardIndex, "title", true);
      if (to >= award.nominees.length) return goTo(awardIndex + 1, "title");
      closeClip();
      return setTarget(to);
    }
    // A showcase: its title, then its video (the results scene), then the next award.
    if (award?.showcase) {
      if (by === 1) return scene === "title" ? goTo(awardIndex, "results") : goTo(awardIndex + 1, "title");
      return scene === "title" ? goBefore() : goTo(awardIndex, "title", true);
    }
    const at = SCENES.findIndex((x) => x.id === scene) + by;
    if (at >= SCENES.length) goTo(awardIndex + 1, "title");
    else if (at < 0) goBefore();
    else goTo(awardIndex, SCENES[at]!.id, by < 0);
  };
  /**
   * Puts DGGer's wildcards and groups in the show or takes them out, staying
   * on the award on show; one that's taken out gives way to the final's title.
   */
  const setEarlier = (on: boolean) => {
    if (on === earlier) return;
    setEarlierState(on);
    try {
      localStorage.setItem(EARLIER_KEY, on ? "on" : "off");
    } catch {}
    if (!loaded || !award) return;
    const next = presented(loaded, on);
    const i = next.findIndex((a) => a.id === award.id);
    if (i >= 0) return setAwardIndex(i);
    announcing.current = null;
    closeClip();
    endCheer();
    setAwardIndex(Math.max(0, next.findIndex((a) => a.id === DGGER.final)));
    setScene("title");
  };
  /** What the controls ask for, from the camera slot or the pop-out window. */
  // Long awards reveal only their top 10 (`boardOf`).
  const rows = award ? boardOf(award).award.results.length : 0;
  const rounds = award && decidedByRunoff(award) ? award.rounds!.length : 0;
  const runCommand = (c: ShowCommand) => {
    if (c.t === "goto") goTo(c.index, c.scene, c.back);
    else if (c.t === "step") step(c.by);
    else if (award && isRecap(award) && (c.t === "reveal" || c.t === "allButTop3")) return;
    else if (c.t === "reveal") setTarget((t) => (c.all ? rows : t + 1 >= rows - 1 ? rows : t + 1));
    else if (c.t === "allButTop3") setTarget((t) => Math.max(t, rows - 3));
    else if (c.t === "runoff") {
      if (!rounds || (c.round !== null && (c.round < 0 || c.round >= rounds))) return;
      setRunoffRound(c.round);
    }
    else if (c.t === "play") {
      const clip = award?.nominees[c.i]?.clip;
      if (clip) setPlaying(clip);
    } else if (c.t === "simple") setSimple(c.on);
    else if (c.t === "breakdown") setBreakdown(c.on);
    else if (c.t === "earlier") setEarlier(c.on);
    else if (c.t === "announce") {
      if (award && scene === "results") announce(award);
    } else if (c.t === "close") closeClip();
    else if (c.t === "music") toggleMusic();
    else if (c.t === "volume") music.setVolume(Math.min(1, Math.max(0, c.v)));
    else if (c.t === "chat") {
      if (c.on !== chatOpen) onChat();
    } else if (c.t === "frame") setFrameOn(c.on);
    else if (c.t === "votes") setVotes(c.v);
    else if (c.t === "full") (c.on ? enterFull : leaveFull)();
    else if (c.t === "settings") setSettingsOpen(c.open);
    else if (c.t === "resetLayout") resetLayout();
  };
  // Simple controls: once the first choices are in, the runoff plays round
  // by round by itself (rinlux), unless the breakdown is being stepped by hand.
  useEffect(() => {
    if (!simple || breakdown || scene !== "results" || !boardDone || !rounds || playing) return;
    if (runoffRound !== null && runoffRound >= rounds - 1) return;
    const t = setTimeout(() => setRunoffRound((r) => (r === null ? 0 : r + 1)), runoffRound === null ? 2000 : 3000);
    return () => clearTimeout(t);
  }, [simple, breakdown, scene, boardDone, rounds, runoffRound, playing]);
  // Back where the show was before a reload, once its awards are in. A board
  // that was all in comes back finished; one not yet started (or part way)
  // starts again as on arrival, so an announcer video or the simple
  // controls' reveal still play.
  useEffect(() => {
    const p = resume.current;
    if (!p || !show) return;
    resume.current = null;
    const i = show.findIndex((a) => a.id === p.award);
    if (i < 0) return;
    if (p.scene === "winner") {
      setAwardIndex(i);
      setScene("winner");
    } else if (p.scene === "results" && !show[i]!.showcase && p.target >= boardOf(show[i]!).award.results.length) {
      goTo(i, "results", true);
      setRunoffRound(p.runoff);
    } else {
      goTo(i, p.scene);
      if (p.scene === "results" && isRecap(show[i]!)) return setTarget(Math.min(p.target, show[i]!.nominees.length - 1));
      if (p.scene === "results" && p.target > 0 && !simpleNow.current && !show[i]!.announcer) setTarget(p.target);
    }
  }, [show]);
  useEffect(() => {
    if (!award || !votes || resume.current) return;
    const p: ShowPosition = { at: Date.now(), award: award.id, scene, target, runoff: runoffRound, votes };
    try {
      localStorage.setItem(SHOW_KEY, JSON.stringify(p));
    } catch {}
  }, [award?.id, scene, target, runoffRound, votes]);
  // A newer build is live (src/lib/version.ts): load it on a scene change,
  // where the reload comes back to the same place, but not while the music
  // plays (it needs a click to start again) or in full screen (likewise).
  const sceneKey = award ? `${award.id}/${scene}` : "";
  const lastScene = useRef("");
  useEffect(() => {
    const was = lastScene.current;
    lastScene.current = sceneKey;
    if (!was || !sceneKey || was === sceneKey) return;
    if (updateReady() && !music.playing && !document.fullscreenElement) location.reload();
  }, [sceneKey]);
  const showState: ShowState = {
    awards: show?.map((a) => a.title) ?? [],
    awardIndex,
    scene,
    target,
    rows,
    revealed,
    runoff: rounds && scene === "results" ? { rounds, round: runoffRound, ready: boardDone } : null,
    clips: (award?.nominees ?? []).flatMap((n, i) => (n.clip ? [{ i, title: n.title }] : [])),
    playing: !!playing,
    announcer: !!award?.announcer,
    simple,
    breakdown,
    showcase: !!award?.showcase,
    recap: award && isRecap(award) ? { at: scene === "results" ? target : 0, of: award.nominees.length } : null,
    earlier: hasEarlier ? { on: earlier, here: !!award && (award.id === DGGER.final || isEarlierRound(award.id)) } : null,
    simulated: votes === "simulated",
    music: { playing: musicState.playing, muted: musicState.muted, volume: musicState.volume },
    chatOpen,
    frameOn,
    votes,
    realVotes,
    full,
    settingsOpen,
  };
  const poppedOut = useStageChannel(showState, runCommand);
  // A link that opens the big screen set up as it is now (the settings
  // `URL_SETTINGS` and Site.tsx read), to share or to set up another PC.
  // Where copying isn't allowed, the link is shown to copy by hand.
  const [setupCopied, setSetupCopied] = useState<string | null>(null);
  const copySetup = () => {
    const q = new URLSearchParams();
    if (full) q.set("bare", "1");
    q.set("chat", chatOpen ? "on" : "off");
    q.set("feed", feed);
    if (votes) q.set("votes", votes);
    q.set("simple", simple ? "on" : "off");
    q.set("frame", frameOn ? "on" : "off");
    const link = `${location.origin}${location.pathname}?${q}#stage`;
    navigator.clipboard
      ?.writeText(link)
      .then(() => {
        setSetupCopied("copied");
        setTimeout(() => setSetupCopied((c) => (c === "copied" ? null : c)), 2000);
      })
      .catch(() => setSetupCopied(link)) ?? setSetupCopied(link);
  };
  // stats() in the browser's console (dev tools on the presenter's window):
  // where the show is and how the page is doing, for checking it live.
  const statsNow = useRef<() => object>(() => ({}));
  statsNow.current = () => ({
    build: pageVersion(),
    newerBuildWaiting: updateReady(),
    award: award ? `${awardIndex + 1} of ${show?.length}: ${award.title} (${award.id})` : null,
    scene,
    revealed: scene === "results" ? `${Math.min(target, rows)} of ${rows}` : null,
    runoffRound,
    votes,
    feed,
    chat: status.connected ? "connected" : `not connected${status.note ? `: ${status.note}` : ""}`,
    ...stats,
    clip: playing ? "playing" : null,
    music: musicState.playing ? "playing" : "off",
    full,
    simple,
    loading: loadNote,
  });
  useEffect(() => {
    const w = window as unknown as { stats?: () => object };
    w.stats = () => statsNow.current();
    return () => {
      delete w.stats;
    };
  }, []);
  const popup = useRef<Window | null>(null);
  // The Settings menu sits in the lab's header row (Site.tsx's #lab-tools).
  const [toolsEl, setToolsEl] = useState<HTMLElement | null>(null);
  useEffect(() => setToolsEl(document.getElementById("lab-tools")), []);
  const cheer = (el: HTMLElement) => {
    const frame = sceneBox.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!frame) return;
    fire("CHEERSTINY", r.left - frame.left + 40, r.top - frame.top, 8);
    setTimeout(() => fire("Klappa", r.left - frame.left + 180, r.top - frame.top, 8), 200);
  };

  // Esc leaves full screen (when the browser's own full screen isn't on: then
  // the browser takes Esc, and "fullscreenchange" above leaves ours), unless
  // Settings is open or the layout is being arranged.
  useEffect(() => {
    if (!full) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || settingsOpen || arranging) return;
      leaveFull();
    };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  });
  // Leaving the big screen leaves full screen too.
  useEffect(() => () => onFull(false), [onFull]);
  const settingsBody = (
      <div className="space-y-3">
        <label className="flex items-center justify-between gap-3">
          Votes
          <select value={votes ?? "real"} onChange={(e) => setVotes(e.currentTarget.value as "real" | "simulated")} className="cozy-input py-1!">
            {realVotes && <option value="real">Real votes</option>}
            <option value="simulated">Simulated (made up, never saved)</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={chatOpen} onChange={onChat} /> Website chat
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={frameOn} onChange={(e) => setFrameOn(e.currentTarget.checked)} /> Camera frame and "Place camera here"
        </label>
        <label className="flex items-center gap-2" title="Hides the site's header, and asks the browser for full screen. Esc leaves.">
          <input type="checkbox" checked={full} onChange={(e) => (e.currentTarget.checked ? enterFull() : leaveFull())} /> Full screen
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`cozy-btn py-1! ${arranging ? "primary" : ""}`}
            onClick={() => {
              setArranging(!arranging);
              setSettingsOpen(false);
            }}
          >
            {arranging ? "Done arranging" : "Arrange layout"}
          </button>
          <button type="button" className="cozy-btn py-1!" onClick={resetLayout}>
            Reset layout
          </button>
          {poppedOut ? (
            <button
              type="button"
              className="cozy-btn py-1!"
              onClick={() => {
                popup.current?.close();
                popup.current = null;
              }}
            >
              Close the pop-out controls
            </button>
          ) : (
            <button
              type="button"
              className="cozy-btn py-1!"
              onClick={() => {
                popup.current = popOutControls();
                setSettingsOpen(false);
              }}
            >
              Pop out controls
            </button>
          )}
          <button type="button" className="cozy-btn py-1!" onClick={copySetup} title="This page's address with the settings above, to set up another browser or PC the same way">
            {setupCopied === "copied" ? "Link copied" : "Copy link to this setup"}
          </button>
        </div>
        {setupCopied && setupCopied !== "copied" && (
          <input readOnly value={setupCopied} onFocus={(e) => e.currentTarget.select()} className="cozy-input w-full py-1! text-xs" aria-label="Link to this setup" />
        )}
        <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
          The controls sit in the camera slot, under the streamer's camera on stream. Popped out, they're in a small window of their own,
          and the slot shows only the frame.
        </p>
        <label className="flex items-center justify-between gap-2" title="How the characters move to the music">
          Dancing
          <select value={moves} onChange={(e) => setMoves(e.currentTarget.value as Moves)} className="cozy-input py-1!">
            {MOVES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <details className="rounded-xl p-3" style={{ background: "var(--cream)" }}>
          <summary className="cursor-pointer">Advanced</summary>
          <div className="mt-3 grid gap-3">
            <label className="flex items-center justify-between gap-2">
              Chat from
              <select value={feed} onChange={(e) => setFeed(e.currentTarget.value as Feed)} className="cozy-input py-1!">
                <option value="sim">Simulator</option>
                <option value="replay">Replay real chat</option>
                <option value="omnichat">Live: destiny.gg, Kick and YouTube (omnichat)</option>
                <option value="dgg">Live: destiny.gg chat only</option>
                <option value="gum">Test: gum.vyneer.me (Anything Else's chat)</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              Who shows up
              <select value={who} onChange={(e) => setWho(e.currentTarget.value as Cast["who"])} className="cozy-input py-1!">
                <option value="everyone">Everyone who chats</option>
                <option value="emotes">Only emote messages</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              When full
              <select value={whenFull} onChange={(e) => setWhenFull(e.currentTarget.value as Cast["whenFull"])} className="cozy-input py-1!">
                <option value="keep">Keep who's there</option>
                <option value="swap">Swap in newcomers</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="w-36 shrink-0">Characters at most</span>
              <input type="range" min={10} max={400} step={10} value={max} onChange={(e) => setMax(Number(e.currentTarget.value))} className="cozy-range min-w-0 flex-1" />
              <span className="w-12 text-right tabular-nums">{max}</span>
            </label>
            <label className="flex items-center gap-2" title="How long someone stays after their last message">
              <span className="w-36 shrink-0">Stays for</span>
              <input type="range" min={1} max={30} step={1} value={stayMin} onChange={(e) => setStayMin(Number(e.currentTarget.value))} className="cozy-range min-w-0 flex-1" />
              <span className="w-12 text-right tabular-nums">{stayMin} min</span>
            </label>
            <label className="flex items-center gap-2" title="New characters a second, at most">
              <span className="w-36 shrink-0">Arrivals</span>
              <input type="range" min={0.5} max={10} step={0.5} value={arrivalRate} onChange={(e) => setArrivalRate(Number(e.currentTarget.value))} className="cozy-range min-w-0 flex-1" />
              <span className="w-12 text-right tabular-nums">{arrivalRate}/s</span>
            </label>
            {feed === "replay" && (
              <>
                <label className="flex items-center justify-between gap-2" title={REPLAYS.find((r) => r.id === replayId)?.about}>
                  Moment
                  <select value={replayId} onChange={(e) => setReplayId(e.currentTarget.value)} className="cozy-input min-w-0 py-1!">
                    {REPLAYS.map((r) => (
                      <option key={r.id} value={r.id} title={r.about}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2" title="Faster than real, to test beyond destiny.gg's records">
                  Speed
                  <select value={replaySpeed} onChange={(e) => setReplaySpeed(Number(e.currentTarget.value))} className="cozy-input py-1!">
                    {[1, 2, 4, 10].map((x) => (
                      <option key={x} value={x}>
                        {x === 1 ? "As it happened" : `${x}× as fast`}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {feed === "sim" && (
              <>
                <label className="flex items-center gap-2">
                  <span className="w-36 shrink-0">Messages a second</span>
                  <input type="range" min={1} max={5000} step={1} value={rate} onChange={(e) => setRate(Number(e.currentTarget.value))} className="cozy-range min-w-0 flex-1" />
                  <span className="w-12 text-right tabular-nums">{rate}</span>
                </label>
                <label className="flex items-center gap-2">
                  <span className="w-36 shrink-0">Emote-only</span>
                  <input type="range" min={0} max={1} step={0.05} value={emoteShare} onChange={(e) => setEmoteShare(Number(e.currentTarget.value))} className="cozy-range min-w-0 flex-1" />
                  <span className="w-12 text-right tabular-nums">{Math.round(emoteShare * 100)}%</span>
                </label>
              </>
            )}
            <label className="flex items-center gap-2" title="Newcomers who fly in the sky beside the scene, under a propeller hat">
              <span className="w-36 shrink-0">Flying</span>
              <input type="range" min={0} max={0.8} step={0.05} value={flyShare} onChange={(e) => setFlyShare(Number(e.currentTarget.value))} className="cozy-range min-w-0 flex-1" />
              <span className="w-12 text-right tabular-nums">{Math.round(flyShare * 100)}%</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={names} onChange={(e) => setNames(e.currentTarget.checked)} /> Names over characters
            </label>
            <label className="flex items-center gap-2" title="The Verified flair, Notable, Broadcaster and mods">
              <input type="checkbox" checked={showSaid} onChange={(e) => setShowSaid(e.currentTarget.checked)} /> Verified messages in the chat window
            </label>
            <label className="flex items-center justify-between gap-2" title="Over characters on stage, through the chat window's filters">
              Speech bubbles
              <select value={bubbles} onChange={(e) => setBubbles(e.currentTarget.value as Cast["bubbles"])} className="cozy-input py-1!">
                <option value="anyone">Anyone, about one a second</option>
                <option value="verified">Verified people only</option>
                <option value="off">None</option>
              </select>
            </label>
            <p className="border-t-2 pt-2 font-black" style={{ borderColor: "var(--panel-border)" }}>
              Chat window
            </p>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={filters.words} onChange={(e) => setFilter("words", e.currentTarget.checked)} /> Everyone's messages, not only emotes
            </label>
            <label className="flex items-center justify-between gap-2" title="When a moderator mutes or bans someone, or deletes a message">
              Muted or banned
              <select value={filters.removed} onChange={(e) => setFilter("removed", e.currentTarget.value as ChatFilters["removed"])} className="cozy-input py-1!">
                <option value="remove">Take their messages out</option>
                <option value="censor">Show &lt;censored&gt;</option>
                <option value="nothing">Leave them</option>
              </select>
            </label>
            <label className="flex items-center gap-2" title="destiny.gg chat's own list, as its Censor bad words setting">
              <input type="checkbox" checked={filters.censor} onChange={(e) => setFilter("censor", e.currentTarget.checked)} /> Star out bad words
            </label>
            {filters.censor && (
              <label className="flex items-center gap-2">
                <span className="w-36 shrink-0">More words</span>
                <input
                  value={filters.extraWords}
                  placeholder="word, another"
                  onChange={(e) => setFilter("extraWords", e.currentTarget.value)}
                  className="cozy-input min-w-0 flex-1 py-1!"
                />
              </label>
            )}
            <label className="flex items-center gap-2" title="The same message again within half a minute: copypastas and spam">
              <input type="checkbox" checked={filters.repeats} onChange={(e) => setFilter("repeats", e.currentTarget.checked)} /> Hide repeats
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={filters.long} onChange={(e) => setFilter("long", e.currentTarget.checked)} /> Hide messages over {LONG_AT} characters
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={filters.links} onChange={(e) => setFilter("links", e.currentTarget.checked)} /> Hide links
            </label>
            <label className="flex items-center justify-between gap-2" title="Set a nominee's destiny.gg username or line in the admin page">
              Beside the winner
              <select value={filters.winnerWords} onChange={(e) => setFilter("winnerWords", e.currentTarget.value as ChatFilters["winnerWords"])} className="cozy-input py-1!">
                <option value="chat">Their last messages in chat</option>
                <option value="line">The line typed in the admin page</option>
                <option value="off">Nothing</option>
              </select>
            </label>
            <p className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
              {stats.fps} fps · {stats.npcs} on stage · {stats.perSecond.toLocaleString()} messages/s ·{" "}
              {feed === "sim" ? "simulator" : feed === "replay" ? "replay" : status.connected ? "live chat connected" : "live chat waiting"}. {status.note}{" "}
              {stats.chatting.toLocaleString()} chatting in the last {stayMin} min.
              {(feed === "sim" || feed === "replay") && ` ${stats.emoteOnly.toLocaleString()} emote-only/s; the aggregator takes ${stats.ingestMs.toFixed(1)} ms each ¼ s.`}
            </p>
          </div>
        </details>
      </div>
  );

  return (
    <div
      ref={screen}
      // Its own stacking context, so the header's Settings menu opens over it.
      // While a clip plays, destiny.gg's emotes hold still (lab.css).
      className={`relative isolate overflow-hidden ${playing ? "clip-on" : ""}`}
      style={{
        height: full ? "100dvh" : "calc(100dvh - var(--lab-header, 64px))",
        background: "linear-gradient(to bottom, var(--sky-top), var(--sky-bottom))",
      }}
    >
      {/* Settings: from the header's tab row, or in full screen (no header) a panel by the camera slot. */}
      {!full &&
        toolsEl &&
        createPortal(
          <SettingsMenu open={settingsOpen} setOpen={setSettingsOpen}>
            {settingsBody}
          </SettingsMenu>,
          toolsEl,
        )}
      {full && settingsOpen && (
        <FloatingSettings near={layout.camera} setOpen={setSettingsOpen}>
          {settingsBody}
        </FloatingSettings>
      )}
      <div
        className="absolute inset-x-0 bottom-0 h-[52%]"
        style={{ background: "var(--ground)", borderTop: "6px solid var(--ground-edge)", borderRadius: "50% 50% 0 0 / 28px 28px 0 0" }}
      />
      {/* The award's name, above the scenes, except on its own title scene. */}
      {award && (scene !== "title" || winner) && (
        <div
          className="absolute z-[200] text-center"
          style={{ left: `${layout.show.x * 100}%`, width: `${layout.show.w * 100}%`, top: `max(8px, calc(${layout.show.y * 100}% - 92px))` }}
        >
          <Sketch className="inline-block" pad={3} radius={20} boil drawOn>
            <div
              key={winner ?? award.id}
              className="lab-pop inline-block rounded-[20px] px-7 py-3 text-2xl font-black sm:text-4xl"
              style={{ background: "var(--panel)" }}
            >
              {winner ? (
                <span className="flex items-center gap-3">
                  <Emote name="CHEERSTINY" size={1.1} title="" /> {winner}
                </span>
              ) : (
                award.title
              )}
            </div>
          </Sketch>
        </div>
      )}
      {/* The scene, lowered in; out of sight while a clip plays over it. */}
      <Movable box="show" rect={layout.show} arranging={arranging} frame={screen} onChange={moveBox("show")} className="pointer-events-none z-[150]">
        {!show && loadNote && (
          <div className="flex justify-center">
            <span className="cozy-panel inline-block px-6 py-4 font-bold">{loadNote}</span>
          </div>
        )}
        {show && show.length === 0 && (
          <div className="flex justify-center">
            <span className="cozy-panel inline-block px-6 py-4 font-bold">No awards to present.</span>
          </div>
        )}
        {award && (
          <div className="relative flex h-full justify-center">
            {/* Beside the winner card, outside the scene's box (which scrolls, so would clip it). */}
            {scene === "winner" && winnerSaid && !shownClip && (
              <div
                ref={winnerBubble}
                className="lab-lower pointer-events-auto absolute top-1/4"
                style={{ left: `calc(50% + ${SCENE_WIDTH.winner} / 2 + 20px)` }}
              >
                <WinnerBubble said={winnerSaid} />
              </div>
            )}
            <div
              key={`${scene}-${award.id}${isRecap(award) && scene === "results" ? `-${target}` : ""}`}
              ref={sceneBox}
              className={`lab-lower pointer-events-auto relative h-fit max-h-full overflow-y-auto ${shownClip ? "invisible" : ""}`}
              style={{ width: SCENE_WIDTH[scene] }}
            >
              {scene === "title" && <TitleCard award={award} index={awardIndex} count={show!.length} />}
              {scene === "options" && <DvdMenu award={award} onPlay={setPlaying} keys={!playing} />}
              {scene === "results" && isRecap(award) && award.nominees[target] && (
                <RecapCard entry={award.nominees[target]} index={target} count={award.nominees.length} onPlay={setPlaying} />
              )}
              {scene === "results" && award.showcase && !isRecap(award) && (
                <div className="cozy-panel p-6 text-center">
                  <h2 className="text-3xl font-black">{award.title}</h2>
                  {award.description && <p className="mt-2 font-semibold" style={{ color: "var(--muted)" }}>{award.description}</p>}
                  {!award.announcer && <p className="mt-4 font-semibold">Its video isn't set yet (the award's Video, in the editor).</p>}
                </div>
              )}
              {scene === "results" && !award.showcase && (
                <div className="cozy-panel relative overflow-hidden p-6">
                  {bursts}
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <span className="cozy-chip coral">Results</span>
                    <span className="cozy-chip green hand text-base!">{award.total.toLocaleString()} {award.unit === "points" ? "ballots" : "votes"}</span>
                  </div>
                  <ResultsBoard
                    key={`${award.id}-${run}`}
                    award={award}
                    target={target}
                    instant={instant}
                    round={runoffRound}
                    onWinner={cheer}
                    onBoardDone={() => setBoardDone(true)}
                    onFinished={() => setRevealed(true)}
                  />
                </div>
              )}
              {scene === "winner" && (
                <WinnerCard award={award} onPlay={setPlaying} onCheer={() => winnerMoment(winnerOf(award))} />
              )}
            </div>
          </div>
        )}
      </Movable>
      {/* A clip, lowered into the show's box (over the scene), and raised away. */}
      {shownClip && (
        <div className="pointer-events-none absolute z-[155]" style={rectStyle(layout.show)}>
          {(
            <div className="flex h-full justify-center">
              <div
                key={shownClip.clipUrl ?? shownClip.embedUrl}
                ref={clipBox}
                className={`pointer-events-auto aspect-[16/10] h-full max-w-full ${playing ? "lab-lower" : "lab-raise"}`}
              >
                <ClipPlayer clip={shownClip} fill onEnded={() => setTimeout(closeClip, 1500)} />
              </div>
            </div>
          )}
        </div>
      )}
      <div
        ref={floor}
        className="pointer-events-none absolute inset-y-0 z-[160]"
        style={{ left: `${floorLeft * 100}%`, width: `${(floorRight - floorLeft) * 100}%` }}
      />

      {/* The camera slot: his camera goes over it on stream. The controls sit in it, so he sees them and viewers don't. */}
      <Movable box="camera" rect={layout.camera} arranging={arranging} frame={screen} onChange={moveBox("camera")} className="z-[250]">
        {(frameOn || !poppedOut) && (
          <div className="absolute inset-0 p-2" style={{ background: "color-mix(in oklab, var(--panel) 92%, transparent)" }}>
            {frameOn && (
              <div className="absolute inset-2.5">
                <Sketch className="h-full w-full" pad={0} radius={16} color="var(--muted)" drawOn>
                  <div className="h-full w-full" />
                </Sketch>
              </div>
            )}
            <div className={`relative z-[2] flex h-full flex-col gap-2 overflow-y-auto p-3 ${poppedOut ? "items-center justify-center" : ""}`}>
              {frameOn && (
                <p className={`text-center font-bold ${poppedOut ? "text-lg" : "text-xs"}`} style={{ color: "var(--muted)" }}>
                  Place camera here
                </p>
              )}
              {!poppedOut && <ShowControls state={showState} send={runCommand} />}
            </div>
          </div>
        )}
      </Movable>

      {/* The chat column, toggled from the top bar or Settings. */}
      {chatOpen && (
        <Movable box="chat" rect={layout.chat} arranging={arranging} frame={screen} onChange={moveBox("chat")} className="z-[250]">
          <aside className="flex h-full w-full flex-col overflow-hidden border-r-2" style={{ background: "var(--panel)", borderColor: "var(--panel-border)" }}>
            <div className="flex items-center justify-between border-b-2 px-4 py-3" style={{ borderColor: "var(--panel-border)" }}>
              <span className="font-black">Chat</span>
              <span className={`cozy-chip ${status.connected ? "green" : ""}`}>{status.connected ? "connected" : "waiting"}</span>
            </div>
            <div ref={chat} className="flex-1 space-y-1 overflow-y-auto px-3 py-2 text-sm">
              {lines.map((l) =>
                l.kind === "combo" ? (
                  // As chat shows a combo: the emote, the count, and HITS or, from 5, C-C-C-COMBO.
                  <div key={l.id} className="flex items-center gap-2 px-1.5 py-1">
                    <Emote name={l.emote} size={0.95} />
                    <span className="text-sm font-black">{l.count}×</span>
                    <span key={l.count} className="lab-combo text-lg font-black italic">
                      {l.count >= 5 ? "C-C-C-COMBO" : "HITS"}
                    </span>
                  </div>
                ) : (
                  <div
                    key={l.id}
                    className="rounded-lg px-1.5 py-0.5"
                    style={l.kind === "said" && l.verified ? { background: "var(--highlight)", borderLeft: "3px solid var(--primary-shadow)" } : undefined}
                  >
                    <PlatformMark platform={l.platform} />
                    <span className={nickClass(l.flair)}>{l.nick}</span>:{" "}
                    {l.kind === "emote" ? (
                      l.seq ? <EmoteRow names={l.seq} size={0.85} /> : <Emote name={l.emote} size={0.85} />
                    ) : l.censored ? (
                      <span className="font-semibold italic" style={{ color: "var(--muted)" }}>
                        {l.text}
                      </span>
                    ) : (
                      <span className="font-semibold">
                        <ChatText text={l.text} emotes={l.emotes} />
                      </span>
                    )}
                  </div>
                ),
              )}
            </div>
          </aside>
        </Movable>
      )}

      {arranging && (
        <div className="absolute top-3 left-1/2 z-[600] -translate-x-1/2">
          <div className="cozy-panel flex flex-wrap items-center gap-3 px-4 py-2 text-sm font-bold">
            <span>Drag a box to move it, or its corner to resize it. Kept in this browser.</span>
            <button type="button" className="cozy-btn py-1!" onClick={resetLayout}>
              Reset layout
            </button>
            <button type="button" className="cozy-btn primary py-1!" onClick={() => setArranging(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Clicks on the controls' gear toggle Settings themselves, so they don't count as clicking away. */
const onGear = (e: PointerEvent) => !!(e.target as Element | null)?.closest?.('[aria-label="Settings"]');

/** In full screen: Settings as a panel beside the camera slot (above it when it's low on the screen). */
function FloatingSettings({ near, setOpen, children }: { near: Layout["camera"]; setOpen: (v: boolean) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !onGear(e)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("pointerdown", away);
    addEventListener("keydown", esc);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", esc);
    };
  }, [setOpen]);
  const low = near.y + near.h / 2 > 0.5;
  return (
    <div
      ref={box}
      className="cozy-panel absolute z-[700] w-[min(440px,92vw)] overflow-y-auto p-4 text-sm font-bold"
      style={{
        color: "var(--text)",
        left: `max(8px, ${near.x * 100}%)`,
        ...(low
          ? { bottom: `calc(${(1 - near.y) * 100}% + 8px)`, maxHeight: `calc(${near.y * 100}% - 16px)` }
          : { top: `calc(${(near.y + near.h) * 100}% + 8px)`, maxHeight: `calc(${(1 - near.y - near.h) * 100}% - 16px)` }),
      }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="font-black">Settings</span>
        <button type="button" className="cozy-btn py-1!" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      {children}
    </div>
  );
}

/** The big screen's Settings: a button in the lab's header row, opening a panel under it. */
function SettingsMenu({ open, setOpen, children }: { open: boolean; setOpen: (v: boolean) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !onGear(e)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("pointerdown", away);
    addEventListener("keydown", esc);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", esc);
    };
  }, [open, setOpen]);
  return (
    <div ref={box} className="relative">
      <button type="button" className="cozy-tab text-sm" aria-expanded={open} aria-selected={open} onClick={() => setOpen(!open)}>
        Settings
      </button>
      {open && (
        <div
          className="cozy-panel absolute top-full right-0 z-[700] mt-2 max-h-[calc(100dvh-var(--lab-header,64px))] w-[min(440px,92vw)] overflow-y-auto p-4 text-sm font-bold"
          style={{ color: "var(--text)" }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

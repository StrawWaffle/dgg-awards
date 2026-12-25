import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useBursts } from "@/lab/Bursts";
import { bioOf } from "@/lib/dgger";
import { Linked } from "@/lab/Linked";
import { Emote } from "@/lab/Emote";
import type { ChatYear, Flair } from "@/server/dgger-chat";
import { sfx } from "@/lab/sfx";
import { reducedMotion } from "@/lab/sketch";
import { type Choice, type Ranking, type RankState, choicesLeft, crossing, current, inPlay, points } from "@/lab/rank";
import { type Step, type TriageState, type Verdict, apply, card, carryOver, phase, result, start } from "@/lab/triage";

/**
 * A chatter to rank: the nominee, its name without the list number, and
 * where to load its destiny.gg profile (the admin route in the lab, the
 * public one for nominees of a points award on the vote page).
 */
export type Chatter = { id: string; name: string; emote: string | null; image: string | null; profile: string | null };
type Profile = {
  name: string;
  url: string;
  photoUrl: string | null;
  tier: string | null;
  team: string | null;
  memberSince: string | null;
  bio: string | null;
  signatureSvg: string | null;
  /** Their DGG Wrapped, if they've published it. */
  wrappedUrl?: string | null;
  /** Their year in chat (src/server/dgger-chat.ts); null if they weren't counted. */
  chat?: ChatYear | null;
};
/** What's saved: the order dealt, and every answer, replayed to get back to where you were. */
type Saved = { order: string[]; steps: Step[] };

// v5, swipe then compare, from 2026-11-10 (v1 ranked batches, v2 merge sort, v3 insertion, v4 knockout only).
const KEY = "lab.rank.wildcards.v5";
const TOP = 10;
const load = (key: string): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const save = (key: string, s: Saved | null) => {
  try {
    if (s) localStorage.setItem(key, JSON.stringify(s));
    else localStorage.removeItem(key);
  } catch {}
};
const shuffled = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
function replay({ order, steps }: Saved): TriageState {
  let s = start(order, TOP);
  for (const step of steps) s = apply(s, step);
  return s;
}

/** A nominee as a chatter to rank. */
export const toChatter = (o: any, profile: (name: string) => string | null): Chatter => {
  const name = String(o.title).replace(/^\d+\.\s*/, "").trim();
  return {
    id: o.id,
    name,
    emote: o.emote ?? null,
    image: o.thumbnailUrl ?? (o.imageId ? `/Media/${o.imageId}` : null),
    profile: name ? profile(name) : null,
  };
};

/**
 * The wildcards: the award voted by points (whatever it's called), or before
 * there was one, the DGGer nominees whose description says "Wildcards".
 */
function useWildcards() {
  const [chatters, setChatters] = useState<Chatter[] | null | "missing">(null);
  useEffect(() => {
    fetch("/api/admin/nominees")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: any[]) => {
        // The award voted by points (the wildcards since scripts/split-wildcards.ts).
        const own: any[] | undefined = data.find((c) => c.votingStyle === "points")?.options;
        const options: any[] = own ?? (data.find((c) => c.id === "dgger")?.options ?? []).filter((o: any) => /wildcard/i.test(o.description ?? ""));
        const list = options.map((o) => toChatter(o, (name) => `/api/admin/dgg-profile/${encodeURIComponent(name)}`)).filter((c) => c.name);
        setChatters(list.length ? list : "missing");
      })
      .catch(() => setChatters("missing"));
  }, []);
  return chatters;
}

/** destiny.gg profiles, loaded once each, by address. */
const profiles = new Map<string, Promise<Profile | null>>();
function profileOf(url: string | null) {
  if (!url) return Promise.resolve(null);
  if (!profiles.has(url)) {
    profiles.set(
      url,
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  return profiles.get(url)!;
}
/** Pictures loaded ahead, held so the browser keeps them. */
const pictures = new Map<string, HTMLImageElement>();
function preloadPicture(src: string | null | undefined) {
  if (!src || pictures.has(src)) return;
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  pictures.set(src, img);
}

/**
 * Load every chatter's card ahead, in the order they'll come up: the
 * destiny.gg profile, its photo and the nominee's picture, three at a time,
 * so neither the swipes nor the comparisons wait on them.
 */
function usePreload(order: string[] | undefined, byId: Map<string, Chatter>) {
  useEffect(() => {
    if (!order) return;
    let live = true;
    const queue = order.map((id) => byId.get(id)).filter((c): c is Chatter => !!c);
    const work = async () => {
      while (live && queue.length) {
        const c = queue.shift()!;
        preloadPicture(c.image);
        const p = await profileOf(c.profile);
        if (live) preloadPicture(p?.photoUrl);
      }
    };
    for (let i = 0; i < 3; i++) void work();
    return () => {
      live = false;
    };
  }, [order, byId]);
}

/** A chatter's destiny.gg profile: undefined while it loads, null for none. */
export function useProfile(url: string | null) {
  const [p, setP] = useState<Profile | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setP(undefined);
    profileOf(url).then((x) => live && setP(x));
    return () => {
      live = false;
    };
  }, [url]);
  return p;
}

/**
 * Experiment: your top ten of the 67 DGGer wildcards with the least effort
 * (src/lab/triage.ts). First a swipe through everyone: yes, no or maybe, one
 * card at a time. Then only the finalists are compared, two at a time, as a
 * knockout (src/lab/rank.ts): equals share places and points (10 down to 1),
 * and a group crossing the line is one pick of exactly those who fit.
 * Everything on the destiny.gg profile is shown. Saved in this browser as you
 * go; nothing is a vote.
 */
export function RankChatters() {
  const chatters = useWildcards();
  if (chatters === null) return <Shell>Loading the wildcards…</Shell>;
  if (chatters === "missing") return <Shell>No wildcards found.</Shell>;
  return (
    <main className="mx-auto max-w-[110rem] px-4 py-6">
      <TopTen chatters={chatters} storageKey={KEY} title={`Your top ${TOP} of the wildcards`} />
    </main>
  );
}

/**
 * Your top ten of `chatters`, saved in this browser under `storageKey` as you
 * go: the swipe, then the comparisons, then the list with points. `done` is
 * shown under the finished list (the vote page puts its Cast button there).
 */
export function TopTen({
  chatters,
  storageKey,
  title,
  tools,
  done,
}: {
  chatters: Chatter[];
  storageKey: string;
  title: string;
  /** Shown in the bar over the card (the vote page's help link). */
  tools?: React.ReactNode;
  done?: (result: Ranking) => React.ReactNode;
}) {
  const key = storageKey;
  const top = TOP;
  const [saved, setSaved] = useState<Saved | null>(() => load(key));
  /** How many were added since the saved run, to say why there's more to swipe. */
  const [changed, setChanged] = useState(0);
  const byId = useMemo(() => new Map(chatters.map((c) => [c.id, c])), [chatters]);
  usePreload(saved?.order, byId);
  // Every chatter's emote, drawn out of sight, so the browser fetches the
  // emote sheets (destiny.gg's emotes.css) before a card needs them.
  const emotes = useMemo(() => [...new Set(chatters.map((c) => c.emote).filter((e): e is string => !!e))], [chatters]);

  // A saved run whose chatters changed since goes on with every answer that still holds.
  useEffect(() => {
    const ids = chatters.map((c) => c.id);
    if (!saved || saved.order.length !== ids.length || !saved.order.every((id) => byId.has(id))) {
      let fresh: Saved = { order: shuffled(ids), steps: [] };
      if (saved?.steps.length) {
        try {
          fresh = carryOver(saved.order, saved.steps, ids, top);
          setChanged(ids.filter((id) => !saved.order.includes(id)).length);
        } catch {}
      }
      setSaved(fresh);
      save(key, fresh);
    }
  }, [chatters, byId]);

  const state = useMemo(() => {
    if (!saved || !byId.size || !saved.order.every((id) => byId.has(id))) return null;
    try {
      return replay(saved);
    } catch {
      return null;
    }
  }, [saved, byId]);

  const step = (s: Step) => {
    const nextSaved = { ...saved!, steps: [...saved!.steps, s] };
    setSaved(nextSaved);
    save(key, nextSaved);
  };
  const back = () => {
    if (!saved?.steps.length) return;
    sfx.back();
    const nextSaved = { ...saved, steps: saved.steps.slice(0, -1) };
    setSaved(nextSaved);
    save(key, nextSaved);
  };
  const held = useHeldKey();
  // A yes cheers with the chatter's emote in the strip under the controls:
  // out of the way of the card, and on the page, so it outlasts the card
  // (each card is a fresh Swipe).
  const [cheer, fire] = useBursts({ spill: true });
  const strip = useRef<HTMLDivElement>(null);
  const onYes = (emote: string) => {
    const el = strip.current;
    if (el) fire(emote, el.clientWidth / 2 - 20, el.clientHeight - 48, 7, 2600, 2.2);
  };
  // Backspace steps back, like the button.
  useKeydown((e) => {
    if (e.key !== "Backspace" || e.repeat || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    back();
  });
  const restart = () => {
    if (!confirm("Start over? Your answers so far are cleared.")) return;
    const fresh = { order: shuffled(chatters.map((c) => c.id)), steps: [] };
    setSaved(fresh);
    save(key, fresh);
  };

  // A little fanfare when the last answer finishes the top ten (not on loading a finished run).
  const wasDone = useRef<boolean | null>(null);
  const isDone = state ? phase(state) === "done" : null;
  useEffect(() => {
    if (isDone === null) return;
    if (isDone && wasDone.current === false) sfx.done();
    wasDone.current = isDone;
  }, [isDone]);

  if (!state) return <div className="cozy-panel p-8 font-semibold">Loading…</div>;

  const at = phase(state);
  const bracket = state.bracket;
  const match = bracket && current(bracket);
  const cross = bracket && crossing(bracket);
  const swiping = card(state);
  const left = bracket ? choicesLeft(bracket) : null;
  const compared = bracket?.asked ?? 0;
  // The question on top, and how far along: short on a phone.
  const ask =
    at === "again"
      ? { emote: "Hmm", text: "Still a yes?" }
      : match
        ? { emote: "PepoThink", text: match.placing === 1 ? "Who's better?" : `Who's better, for ${ordinal(match.placing)}?` }
        : at === "swipe"
          ? { emote: "PepoThink", text: "Top 10 material?" }
          : null;
  const along = swiping
    ? {
        short: `${swiping.n} of ${swiping.of}`,
        long: at === "again" ? `${swiping.n} of ${swiping.of} · ${swiping.kept} kept` : `${swiping.n} of ${swiping.of} · ${swiping.yes} yes, ${swiping.maybe} maybe`,
      }
    : at === "pick"
      ? { short: "the last one", long: `comparison ${compared + 1}, the last one` }
      : at === "done"
        ? { short: "Done", long: `Done: ${state.swipes} swipes, ${compared} comparisons.` }
        : { short: `~${Math.max(1, left!.about)} to go`, long: `comparison ${compared + 1} · about ${Math.max(1, left!.about)} to go, at most ${Math.max(1, left!.most)}` };
  const asking = !!swiping || (!!bracket && !!match);
  return (
    <div className="space-y-4">
      <div aria-hidden className="pointer-events-none fixed top-0 -left-[9999px] opacity-0">
        {emotes.map((e) => (
          <span key={e} className="text">
            <span className={`emote ${e}`} />
          </span>
        ))}
      </div>
      {/* While there's a question: exactly one screen, with the answers always in view (lab.css). */}
      <div className={asking ? "rank-fit" : "space-y-4"}>
        <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1.5 sm:gap-x-3">
          {ask && (
            <span className="max-sm:hidden">
              <Emote name={ask.emote} size={0.9} title="" />
            </span>
          )}
          <h2 className="font-black sm:text-2xl">{ask?.text ?? title}</h2>
          <span className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
            <span className="sm:hidden">{along.short}</span>
            <span className="max-sm:hidden">{along.long}</span>
          </span>
          <span className="ml-auto flex flex-wrap items-center gap-1.5 text-sm sm:gap-3">
            {tools}
            <button type="button" className={`cozy-btn rank-tool${pressed(held, "Backspace")}`} onClick={back} disabled={!saved?.steps.length} title="Key: Backspace">
              Back
            </button>
            <button type="button" className="cozy-btn rank-tool" onClick={restart} aria-label="Start over">
              <span className="sm:hidden">Restart</span>
              <span className="max-sm:hidden">Start over</span>
            </button>
          </span>
        </header>
        {changed > 0 && at === "swipe" && (
          <p className="text-center text-sm font-semibold">
            {changed === 1 ? "Someone was" : `${changed} people were`} added since you started. Your answers are kept.
          </p>
        )}
        {swiping && (
          <Swipe
            key={`${at}-${swiping.n}`}
            id={swiping.id}
            again={at === "again"}
            next={at === "again" ? state.again![swiping.n] : state.order[swiping.n]}
            byId={byId}
            onSwipe={(v) => step({ swipe: v })}
            onYes={onYes}
          />
        )}
        {bracket && match && <Compare key={bracket.asked} state={bracket} match={match} byId={byId} onChoose={step} />}
        {/* Where a yes cheers from: over the bottom of the card, taking no room. */}
        {swiping && (
          <div ref={strip} className="pointer-events-none absolute inset-x-0 bottom-0 h-40">
            {cheer}
          </div>
        )}
      </div>
      {bracket && at === "pick" && cross && <Pick group={cross.group} need={cross.need} place={cross.place} top={top} byId={byId} onKeep={(ids) => step({ keep: ids })} />}
      {at === "done" && <Final result={result(state)} byId={byId} top={top} />}
      {at === "done" && done?.(result(state))}
      {bracket && at !== "done" && <Standings state={bracket} byId={byId} />}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <div className="cozy-panel p-8 font-semibold">{children}</div>
    </main>
  );
}

/**
 * A keyboard key, on the button it presses, so the keys explain themselves.
 * Mr. Breakfast's Free Prompts (CC0), in src/media/key-*.svg. Hidden on
 * touch screens, which have no keys.
 */
/** Spelt out in full, so tests/data.test.ts can check each file exists. */
const KEY_SVG = {
  left: "/Media/key-left.svg",
  right: "/Media/key-right.svg",
  down: "/Media/key-down.svg",
  equals: "/Media/key-equals.svg",
  backspace: "/Media/key-backspace.svg",
};
function Key({ name, label, small = false }: { name: "left" | "right" | "down" | "equals" | "backspace"; label: string; small?: boolean }) {
  return (
    <img
      src={KEY_SVG[name]}
      alt={label}
      title={`Key: ${label}`}
      className={`rank-key w-auto shrink-0 ${small ? "h-9" : "h-14"}`}
      draggable={false}
    />
  );
}

/**
 * A keydown handler, registered once and reading the latest render through a
 * ref. (Re-registering on every render dropped presses: holding a key
 * re-renders mid-press, and a listener swapped out during an event misses it.)
 */
function useKeydown(handler: (e: KeyboardEvent) => void) {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const key = (e: KeyboardEvent) => latest.current(e);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
}

/** The key held down right now, so its button can show it pressed. */
function useHeldKey() {
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => {
    const down = (e: KeyboardEvent) => setHeld(e.key);
    const up = () => setHeld(null);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", up);
    };
  }, []);
  return held;
}
const pressed = (held: string | null, ...keys: string[]) => (held && keys.includes(held) ? " is-pressed" : "");

/**
 * The label for a chatter's emote, which isn't their most used one (that's
 * OMEGALUL for most) but the one they use most out of proportion: see the
 * handoff ("Emotes redone"). Hover (or focus) explains.
 */
function Trademark() {
  return (
    <span
      tabIndex={0}
      className="cursor-help underline decoration-dotted underline-offset-2"
      title="The emote they use most out of proportion: how many times more often they post it than chat does overall, among emotes that are at least 1% of theirs. From this year's chat logs."
    >
      Trademark emote
    </span>
  );
}

function Face({ chatter, size }: { chatter: Chatter; size: number }) {
  if (chatter.image) return <img src={chatter.image} alt="" className="h-full w-full object-cover" />;
  if (chatter.emote) return <Emote name={chatter.emote} size={size} />;
  return (
    <span className="hand font-bold" style={{ fontSize: `${size * 1.3}rem`, color: "var(--muted)" }}>
      {chatter.name.charAt(0).toUpperCase()}
    </span>
  );
}

/**
 * One card: yes (top ten material), no, or maybe. Keys ← ↓ →, the buttons, or
 * dragging the card. It flies off the way it went, with a sound; a yes throws
 * a few of their emote. The second pass, over too many yeses, is yes or no.
 */
function Swipe({
  id,
  again,
  next,
  byId,
  onSwipe,
  onYes,
}: {
  id: string;
  again: boolean;
  next: string | undefined;
  byId: Map<string, Chatter>;
  onSwipe: (v: Verdict) => void;
  onYes: (emote: string) => void;
}) {
  const [dx, setDx] = useState(0);
  const [gone, setGone] = useState<Verdict | null>(null);
  const from = useRef<number | null>(null);
  const held = useHeldKey();
  const chatter = byId.get(id)!;
  // Load the next card's profile while this one is up.
  useEffect(() => {
    if (next) profileOf(byId.get(next)!.profile);
  }, [next, byId]);
  // One answer per card, even from two presses before the next render.
  const answered = useRef(false);
  const decide = (v: Verdict) => {
    if (gone || answered.current) return;
    answered.current = true;
    setGone(v);
    sfx[v]();
    if (v === "yes" && chatter.emote) onYes(chatter.emote);
    setTimeout(() => onSwipe(v), reducedMotion() ? 0 : 230);
  };
  useKeydown((e) => {
    if (e.repeat || e.target instanceof HTMLInputElement) return;
    if (e.key === "ArrowLeft") decide("no");
    else if (e.key === "ArrowRight") decide("yes");
    else if (!again && (e.key === "ArrowDown" || e.key === "m")) decide("maybe");
    else return;
    e.preventDefault();
  });
  const lean = gone ?? (dx > 40 ? "yes" : dx < -40 ? "no" : null);
  const shown = (v: Verdict) => (gone === v ? 1 : v === "yes" ? Math.min(1, Math.max(0, (dx - 20) / 90)) : v === "no" ? Math.min(1, Math.max(0, (-dx - 20) / 90)) : 0);
  const transform =
    gone === "yes"
      ? "translateX(130%) rotate(14deg)"
      : gone === "no"
        ? "translateX(-130%) rotate(-14deg)"
        : gone === "maybe"
          ? "translateY(70px) scale(0.92)"
          : `translateX(${dx}px) rotate(${dx / 30}deg)`;
  return (
    <section className="relative mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-3 sm:gap-4">
      <div className="rank-card-in max-h-[38rem] min-h-0 flex-1">
        <div
          className="cozy-panel relative h-full touch-pan-y select-none p-2.5 sm:p-4"
          style={{
            transform,
            opacity: gone ? 0 : 1,
            transition: from.current !== null ? "none" : gone ? "transform 230ms ease-in, opacity 230ms ease-in" : "transform 150ms ease",
            borderColor: lean === "yes" ? "var(--primary-shadow)" : lean === "no" ? "var(--coral)" : undefined,
            cursor: from.current !== null ? "grabbing" : "grab",
          }}
          onPointerDown={(e) => {
            if (gone || (e.target as HTMLElement).closest("a")) return;
            from.current = e.clientX;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => from.current !== null && setDx(e.clientX - from.current)}
          onPointerUp={() => {
            if (from.current === null) return;
            from.current = null;
            const d = dx;
            setDx(0);
            if (d > 100) decide("yes");
            else if (d < -100) decide("no");
          }}
          onPointerCancel={() => {
            from.current = null;
            setDx(0);
          }}
        >
          <span className="rank-stamp" style={{ left: "1.25rem", color: "var(--primary-shadow)", opacity: shown("yes"), transform: "rotate(-12deg)" }}>
            Yes! <Emote name="Klappa" size={1} title="" />
          </span>
          <span className="rank-stamp" style={{ right: "1.25rem", color: "var(--coral)", opacity: shown("no"), transform: "rotate(12deg)" }}>
            Nope <Emote name="NoThanks" size={1} title="" />
          </span>
          {gone === "maybe" && (
            <span className="rank-stamp" style={{ left: "50%", translate: "-50% 0", color: "var(--muted)" }}>
              Maybe <Emote name="Hmm" size={1} title="" />
            </span>
          )}
          <HeroCard chatter={chatter} />
        </div>
      </div>
      <div className="rank-answers">
        <button type="button" className={`cozy-btn rank-btn${pressed(held, "ArrowLeft")}`} onClick={() => decide("no")}>
          <Key name="left" label="Left arrow" />
          No
        </button>
        {!again && (
          <button type="button" className={`cozy-btn rank-btn${pressed(held, "ArrowDown", "m")}`} onClick={() => decide("maybe")}>
            <Key name="down" label="Down arrow" />
            Maybe
          </button>
        )}
        <button type="button" className={`cozy-btn primary rank-btn${pressed(held, "ArrowRight")}`} onClick={() => decide("yes")}>
          Yes
          <Key name="right" label="Right arrow" />
        </button>
      </div>
      <p className="rank-hint text-center text-xs font-semibold" style={{ color: "var(--muted)" }}>
        {again
          ? "You said yes to a lot of them. Only the ones you keep are compared."
          : "Or drag the card. Only the yeses get compared, two at a time, after this (the maybes too if there are fewer than ten yeses)."}
      </p>
    </section>
  );
}

/** A match: two sides still in the running (each may be a group of equals). Pick one, or equal. */
function Compare({
  state,
  match,
  byId,
  onChoose,
}: {
  state: RankState;
  match: NonNullable<ReturnType<typeof current>>;
  byId: Map<string, Chatter>;
  onChoose: (c: Choice) => void;
}) {
  // The pick shows for a moment (the winner pops, the other fades) before the next match.
  const [picked, setPicked] = useState<Choice | null>(null);
  const held = useHeldKey();
  const answered = useRef(false);
  const choose = (c: Choice) => {
    if (picked || answered.current) return;
    answered.current = true;
    setPicked(c);
    if (c === "tie") sfx.tie();
    else sfx.pick();
    setTimeout(() => onChoose(c), reducedMotion() ? 0 : 200);
  };
  useKeydown((e) => {
    // One choice per press: holding a key down doesn't keep answering.
    if (e.repeat || e.target instanceof HTMLInputElement) return;
    if (e.key === "ArrowLeft") choose("left");
    else if (e.key === "ArrowRight") choose("right");
    else if (e.key === "ArrowDown" || e.key === "=") choose("tie");
    else return;
    e.preventDefault();
  });
  const placeOf = (id: string) => state.placed.findIndex((g) => g.includes(id)) + 1;
  /** "Unbeaten", or who they lost to, by place. */
  const record = (g: string[]) => {
    const beatenBy = [...new Set(g.flatMap((id) => state.lostTo[id] ?? []))];
    if (!beatenBy.length) return { text: "Unbeaten", emote: "GIGACHAD" };
    return { text: `Lost to ${beatenBy.map((id) => `#${placeOf(id)} ${byId.get(id)!.name}`).join(", ")}`, emote: "PepeHands" };
  };
  const side = (g: string[], c: Choice) => {
    const won = picked === c || picked === "tie";
    const lost = picked !== null && !won;
    return (
      // Clickable anywhere, for the mouse and touch; the buttons below are for the keyboard and screen readers.
      <div
        onClick={() => choose(c)}
        className="cozy-card flex min-h-0 min-w-0 cursor-pointer flex-col gap-2 overflow-hidden rounded-[20px] border-2 p-2 sm:p-3"
        style={{
          background: "var(--cream)",
          borderColor: won ? "var(--primary-shadow)" : "var(--panel-border)",
          boxShadow: `0 5px 0 ${won ? "var(--primary-shadow)" : "var(--cream-shadow)"}`,
          transform: won ? "scale(1.015)" : lost ? "scale(0.97)" : undefined,
          opacity: lost ? 0.45 : 1,
          transition: "transform 150ms ease, opacity 150ms ease, border-color 150ms ease",
        }}
      >
        {/* On a phone only what sets them apart: a loss, or equals. */}
        <span className={`flex flex-wrap gap-1.5 ${record(g).text === "Unbeaten" && g.length === 1 ? "max-sm:hidden" : ""}`}>
          <span className="cozy-chip flex items-center gap-1.5">
            <Emote name={record(g).emote} size={0.6} title="" />
            {record(g).text}
          </span>
          {g.length > 1 && <span className="cozy-chip green">{g.length} equal</span>}
        </span>
        {g.length === 1 ? (
          <SideCard chatter={byId.get(g[0]!)!} />
        ) : (
          // Equals: as many beside each other as fit, scrolling in their half.
          <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 14rem), 1fr))" }}>
            {g.map((x) => (
              <SideCard key={x} chatter={byId.get(x)!} free />
            ))}
          </div>
        )}
      </div>
    );
  };
  return (
    <section className="rank-card-in mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-3 sm:gap-4">
      {/* Always side by side, also on a phone: the answers say left and right. */}
      <div className="grid max-h-[38rem] min-h-0 flex-1 grid-cols-2 gap-2 sm:gap-4" style={{ gridTemplateRows: "minmax(0, 1fr)" }}>
        {side(match.left, "left")}
        {side(match.right, "right")}
      </div>
      <div className="rank-answers">
        <button type="button" className={`cozy-btn rank-btn${pressed(held, "ArrowLeft")}`} onClick={() => choose("left")}>
          <Key name="left" label="Left arrow" />
          <span>
            Left<span className="max-sm:hidden"> is better</span>
          </span>
        </button>
        <button type="button" className={`cozy-btn primary rank-btn${pressed(held, "ArrowDown", "=")}`} onClick={() => choose("tie")}>
          <Key name="down" label="Down arrow" />
          Equal
        </button>
        <button type="button" className={`cozy-btn rank-btn${pressed(held, "ArrowRight")}`} onClick={() => choose("right")}>
          <span>
            Right<span className="max-sm:hidden"> is better</span>
          </span>
          <Key name="right" label="Right arrow" />
        </button>
      </div>
      <p className="rank-hint text-center text-xs font-semibold" style={{ color: "var(--muted)" }}>
        Equal ones go on together from here, so every Equal means fewer choices later. Whoever loses to a loser is never
        asked about again.
      </p>
    </section>
  );
}

const ordinal = (n: number) => {
  const r = n % 100;
  const suffix = r >= 11 && r <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10];
  return `${n}${suffix}`;
};

/** A group of equals crossing the top line: keep exactly the ones that fit. They stay equal. */
function Pick({
  group,
  need,
  place,
  top,
  byId,
  onKeep,
}: {
  group: string[];
  need: number;
  place: number;
  top: number;
  byId: Map<string, Chatter>;
  onKeep: (ids: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => {
    sfx.maybe();
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < need ? [...p, id] : p));
  };
  return (
    <section className="space-y-4">
      <p className="cozy-panel px-5 py-3 font-bold" style={{ background: "var(--highlight)" }}>
        {group.length} are ranked equal for places {place} to {place + group.length - 1}, but only {need === 1 ? "one" : need} of them{" "}
        {need === 1 ? "fits" : "fit"} in your top {top}.{" "}
        {need === 1
          ? `Pick the one who stays, in ${ordinal(place)} place; the other${group.length > 2 ? "s" : ""} drop out.`
          : `Pick the ${need} who stay. They stay equal, sharing places ${place} to ${place + need - 1}; the others drop out.`}
      </p>
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(22rem, 1fr))" }}>
        {group.map((id) => {
          const on = picked.includes(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => toggle(id)}
              aria-pressed={on}
              className="cozy-card block w-full space-y-2 rounded-[20px] border-2 p-3 text-left"
              style={{
                background: "var(--cream)",
                borderColor: on ? "var(--primary-shadow)" : "var(--panel-border)",
                boxShadow: `0 5px 0 ${on ? "var(--primary-shadow)" : "var(--cream-shadow)"}`,
              }}
            >
              <span className={`cozy-chip ${on ? "green" : ""}`}>{on ? "Stays" : "Pick"}</span>
              <MatchCard chatter={byId.get(id)!} />
            </button>
          );
        })}
      </div>
      <div className="flex justify-center">
        <button type="button" className="cozy-btn primary" disabled={picked.length !== need} onClick={() => (sfx.pick(), onKeep(picked))}>
          {picked.length === need ? `Keep these ${need}` : `Pick ${need - picked.length} more`}
        </button>
      </div>
    </section>
  );
}

/** Placed so far, small, and how many are still in the running. */
function Standings({ state, byId }: { state: RankState; byId: Map<string, Chatter> }) {
  let place = 1;
  const rows = state.placed.map((g) => {
    const row = { place, ids: g };
    place += g.length;
    return row;
  });
  const placedCount = state.placed.flat().length;
  const playing = inPlay(state).length;
  const out = byId.size - placedCount - playing;
  return (
    <section className="cozy-panel space-y-2 p-4">
      <p className="text-sm font-black">
        So far: {placedCount} placed, {playing} still in the running{out > 0 && `, ${out} out`}
      </p>
      {rows.length > 0 && (
        <ol className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.ids[0]} className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5">
              <span className="hand font-bold" style={{ color: "var(--muted)" }}>
                {r.place}
              </span>
              {r.ids.map((id, i) => (
                <span key={id} className="flex items-center gap-1">
                  {i > 0 && <span style={{ color: "var(--muted)" }}>=</span>}
                  <span className="flex h-6 w-8 items-center justify-center overflow-hidden rounded" style={{ background: "var(--cream)" }}>
                    <Face chatter={byId.get(id)!} size={0.65} />
                  </span>
                  <span className="font-bold">{byId.get(id)!.name}</span>
                </span>
              ))}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** "November 10, 2020" → whole years since, or null. */
function yearsSince(memberSince: string) {
  const t = Date.parse(memberSince);
  if (Number.isNaN(t)) return null;
  return Math.floor((Date.now() - t) / (365.25 * 24 * 3600 * 1000));
}
const yearsText = (y: number) => (y < 1 ? "Under a year" : `${y} year${y === 1 ? "" : "s"}`);

/** destiny.gg's subscriber flair colours, by tier (the site has them for chat names). */
const TIER_COLOR: Record<number, string> = {
  1: "var(--nick-flair13)",
  2: "var(--nick-flair1)",
  3: "var(--nick-flair3)",
  4: "var(--nick-flair8)",
  5: "var(--nick-flair42)",
};
const tierOf = (tier: string | null) => {
  const n = Number(tier?.match(/\d+/)?.[0]);
  return n ? { n, color: TIER_COLOR[n] ?? "var(--nick-subscriber)" } : null;
};
/** The two teams, each with its emote and colour. */
const teamOf = (team: string | null) => {
  const name = team?.replace(/^Team\s+/i, "").trim();
  if (!name) return null;
  if (/^pepe$/i.test(name)) return { name: "PEPE", emote: "PEPE", color: "var(--green)" };
  if (/^yee$/i.test(name)) return { name: "YEE", emote: "YEE", color: "var(--nick-moderator)" };
  return { name, emote: null, color: "var(--header)" };
};
const tint = (color: string, amount: number) => `color-mix(in oklab, var(--panel), ${color} ${amount}%)`;

/**
 * A chatter's emote (or picture) as big as its box allows, up to `max` times
 * its own size: the box's height follows the screen, and some emotes are very
 * wide (TornadoVernanda's, Bruhm's).
 */
function FitFace({ chatter, max, className = "" }: { chatter: Chatter; max: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);
  const now = useRef(1);
  now.current = fit;
  useLayoutEffect(() => {
    const outer = box.current;
    if (!outer || chatter.image) return;
    const measure = () => {
      const inner = outer.querySelector<HTMLElement>(".emote, .emote-picture");
      if (!inner) return;
      const r = inner.getBoundingClientRect();
      if (!r.width || !r.height || !outer.clientHeight) return;
      // Its own size is what's drawn over how much it's enlarged now. A little room is left for the bobbing.
      const next = Math.max(0.5, Math.min(max, (outer.clientWidth * now.current) / r.width, (outer.clientHeight * 0.88 * now.current) / r.height));
      if (Math.abs(next - now.current) > 0.06) setFit(next);
    };
    measure();
    // The emote stylesheet may still be on its way.
    const t = setTimeout(measure, 300);
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    return () => {
      clearTimeout(t);
      observer.disconnect();
    };
  }, [chatter.id, chatter.image, max]);
  return (
    <div ref={box} className={`rank-bob flex items-center justify-center overflow-hidden ${className}`}>
      <Face chatter={chatter} size={fit} />
    </div>
  );
}

/** A coloured tile with a label. */
function Tile({ label, color, className = "", fit = false, children }: { label: string; color?: string; className?: string; /** Tighter while its card is narrow. */ fit?: boolean; children: React.ReactNode }) {
  const c = color ?? "var(--panel-border)";
  return (
    <div className={`min-w-0 border-2 ${fit ? "rounded-[14px] px-2.5 py-1.5 @2xl:px-4 @2xl:py-2" : "rounded-[16px] px-4 py-3"} ${className}`} style={{ background: color ? tint(c, 12) : "var(--cream)", borderColor: color ? tint(c, 45) : "var(--panel-border)" }}>
      <div className={`font-bold ${fit ? "truncate text-xs @2xl:text-sm" : "text-sm"}`} style={{ color: "var(--muted)" }}>
        {label}
      </div>
      {children}
    </div>
  );
}

/** Empty, said kindly, with an emote. */
function Nothing({ text, emote, size = 0.8 }: { text: string; emote: string; size?: number }) {
  return (
    <span className="flex items-center gap-2 font-semibold" style={{ color: "var(--muted)" }}>
      <Emote name={emote} size={size} title="" />
      {text}
    </span>
  );
}

/** To the chatter's DGG Wrapped (linkers.ooo), for those who published theirs. */
function WrappedLink({ url }: { url: string | null | undefined }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="font-bold whitespace-nowrap underline" onClick={(e) => e.stopPropagation()}>
      Wrapped ↗
    </a>
  );
}
/** A flair or team colour as text: darker on cream, lighter on navy, so it reads. */
const ink = (color: string) => `color-mix(in oklab, ${color}, var(--text) 50%)`;

/** What a profile says, in the words and colours the cards use. */
function useFacts(chatter: Chatter) {
  const p = useProfile(chatter.profile);
  const team = teamOf(p?.team ?? null);
  const tier = tierOf(p?.tier ?? null);
  const years = p?.memberSince ? yearsSince(p.memberSince) : null;
  return { p, team, tier, bio: bioOf(p?.bio), years, hue: team?.color ?? "var(--primary)" };
}

/** A signature, filling its box. */
function Signature({ svg, className = "" }: { svg: string | null; className?: string }) {
  return svg ? (
    <div
      className={`relative [&_svg]:absolute [&_svg]:inset-0 [&_svg]:h-full [&_svg]:w-full ${className}`}
      style={{ color: "var(--text)" }}
      // Rebuilt by the server from path data only (src/server/dgg-profile.ts).
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  ) : (
    <div className={`flex items-center justify-center overflow-hidden ${className}`}>
      <Nothing text="No signature" emote="Hmm" size={0.8} />
    </div>
  );
}

const NAME_SIZE = (name: string) => (name.length > 13 ? "text-lg @2xl:text-2xl" : name.length > 10 ? "text-xl @2xl:text-3xl" : "text-2xl @2xl:text-4xl");

/**
 * The swipe card, with the room of one person: a hero panel tinted by their
 * team (their emote, bobbing; their name; the profile link with their photo),
 * and coloured tiles for everything their destiny.gg profile shows (bar
 * nationality, gender and age, which the site never reads). Tiers wear
 * destiny.gg's flair colours; teams their emote.
 *
 * It fills the height it's given: the emote and the signature take what's
 * left, and a long bio scrolls. Wide, the hero stands beside the tiles;
 * narrow (a phone), it's a band over them.
 */
function HeroCard({ chatter }: { chatter: Chatter }) {
  const { p, team, tier, bio, years, hue } = useFacts(chatter);
  const big = "truncate text-sm font-black @2xl:text-xl";
  const none = { color: "var(--muted)" };
  return (
    <div className="h-full" style={{ containerType: "size" }}>
      <div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-2 @2xl:grid-cols-[minmax(12rem,19rem)_minmax(0,1fr)] @2xl:grid-rows-[minmax(0,1fr)] @2xl:gap-3">
        <div
          className="flex min-h-0 min-w-0 items-center gap-3 rounded-[16px] border-2 px-3 py-2 @2xl:flex-col @2xl:justify-center @2xl:gap-1.5 @2xl:px-4 @2xl:py-3 @2xl:text-center"
          style={{ background: tint(hue, 22), borderColor: tint(hue, 50) }}
        >
          <FitFace chatter={chatter} max={4} className="h-16 w-24 shrink-0 @2xl:h-auto @2xl:max-h-40 @2xl:min-h-0 @2xl:w-full @2xl:flex-1" />
          <div className="min-w-0 @2xl:w-full">
            <div className={`font-black leading-tight [overflow-wrap:anywhere] ${NAME_SIZE(chatter.name)}`}>{chatter.name}</div>
            {chatter.emote && (
              <div className="truncate text-xs font-semibold @2xl:text-sm" style={none}>
                <Trademark />: <b>{chatter.emote}</b>
              </div>
            )}
            {p?.url && (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs @2xl:justify-center @2xl:text-sm">
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-bold underline" onClick={(e) => e.stopPropagation()}>
                  {p.photoUrl && <img src={p.photoUrl} alt="" title="Profile photo" className="h-5 w-5 rounded-full object-cover @2xl:h-6 @2xl:w-6" />}
                  <span>
                    <span className="@max-2xl:hidden">destiny.gg </span>profile ↗
                  </span>
                </a>
                <WrappedLink url={p.wrappedUrl} />
              </div>
            )}
          </div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-2 @2xl:gap-3">
          {p === undefined && (
            <Tile label="Profile" fit>
              <span className="font-semibold" style={none}>
                Loading the profile…
              </span>
            </Tile>
          )}
          {p === null && (
            <Tile label="Profile" fit>
              <Nothing text="No destiny.gg profile found under this name." emote="Hmm" />
            </Tile>
          )}
          {p && (
            <>
              <div className="grid shrink-0 grid-cols-3 gap-2 @2xl:gap-3">
                <Tile label="Subscription" color={tier?.color} fit>
                  <div className={big} style={tier ? { color: ink(tier.color) } : none}>
                    {tier ? `Tier ${tier.n}` : "None"}
                  </div>
                </Tile>
                <Tile label="Team" color={team?.color} fit>
                  <div className={`flex items-center gap-1.5 ${big}`} style={team ? { color: ink(team.color) } : none}>
                    {team?.emote && (
                      <span className="max-sm:hidden">
                        <Emote name={team.emote} size={0.8} title="" />
                      </span>
                    )}
                    {team?.name ?? "None"}
                  </div>
                </Tile>
                <Tile label="Member for" color="var(--header)" fit>
                  <div className={big} title={p.memberSince ? `Since ${p.memberSince}` : undefined}>
                    {years === null ? "?" : years < 1 ? "<1 year" : yearsText(years)}
                  </div>
                </Tile>
              </div>
              <Tile label="Bio" fit className="max-h-[48%] min-h-0 shrink-0 overflow-y-auto">
                {bio ? (
                  <p className="whitespace-pre-line text-sm font-semibold [overflow-wrap:anywhere] @2xl:text-base"><Linked text={bio} /></p>
                ) : (
                  <Nothing text="No bio" emote="SHRUGSTINY" size={0.7} />
                )}
              </Tile>
              <Tile label="Signature" fit className="flex min-h-0 flex-1 flex-col">
                <Signature svg={p.signatureSvg} className="min-h-0 flex-1" />
              </Tile>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * One side of a match: the swipe card for half the width, so two fit beside
 * each other on a phone too. It fills its side; `free` (one of a group of
 * equals, in a list that scrolls) takes its own height instead.
 */
function SideCard({ chatter, free = false }: { chatter: Chatter; free?: boolean }) {
  const { p, team, tier, bio, years, hue } = useFacts(chatter);
  const facts = p && [
    { label: "Sub", text: tier ? `Tier ${tier.n}` : "Not subscribed", color: tier?.color },
    { label: "Team", text: team?.name ?? "No team", color: team?.color },
    { label: "Member", text: years === null ? "?" : years < 1 ? "<1 year" : yearsText(years), color: undefined },
  ];
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${free ? "" : "min-h-0 flex-1"}`} style={{ containerType: "inline-size" }}>
      <div
        className="flex shrink-0 flex-col items-center gap-1 rounded-[14px] border-2 p-2 text-center @sm:flex-row @sm:gap-3 @sm:p-3 @sm:text-left"
        style={{ background: tint(hue, 22), borderColor: tint(hue, 50) }}
      >
        <FitFace chatter={chatter} max={2.4} className="h-12 w-full shrink-0 @sm:h-16 @sm:w-24" />
        <div className="w-full min-w-0 @sm:flex-1">
          <div className={`font-black leading-tight [overflow-wrap:anywhere] ${chatter.name.length > 13 ? "text-sm @sm:text-2xl" : chatter.name.length > 11 ? "text-base @sm:text-2xl" : "text-lg @sm:text-3xl"}`}>{chatter.name}</div>
          <div className="flex flex-wrap items-center gap-x-3 text-xs font-semibold @max-sm:justify-center @sm:text-sm">
            {chatter.emote && (
              <span className="max-w-full truncate @max-sm:hidden" style={{ color: "var(--muted)" }}>
                <Trademark />: <b>{chatter.emote}</b>
              </span>
            )}
            {p?.url && (
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-bold underline" onClick={(e) => e.stopPropagation()}>
                <span className="@max-sm:hidden">destiny.gg </span>profile ↗
              </a>
            )}
            <WrappedLink url={p?.wrappedUrl} />
          </div>
        </div>
      </div>
      {p === undefined && <p className="text-sm font-semibold" style={{ color: "var(--muted)" }}>Loading the profile…</p>}
      {p === null && <Nothing text="No profile found." emote="Hmm" />}
      {facts && (
        <>
          <dl className="grid shrink-0 gap-x-3 gap-y-0.5 text-sm @sm:grid-cols-3 @sm:text-base">
            {facts.map((f) => (
              <div key={f.label} className="flex min-w-0 items-baseline justify-between gap-2 @sm:block">
                <dt className="text-xs font-bold" style={{ color: "var(--muted)" }}>
                  {f.label}
                </dt>
                <dd className="truncate font-black" style={{ color: f.color && ink(f.color) }}>
                  {f.text}
                </dd>
              </div>
            ))}
          </dl>
          <div className={`rounded-[14px] border-2 px-2.5 py-1.5 ${free ? "" : "max-h-[40%] min-h-9 shrink overflow-y-auto"}`} style={{ borderColor: "var(--panel-border)" }}>
            {p.bio && bio ? (
              <p className="whitespace-pre-line text-sm font-semibold [overflow-wrap:anywhere] @sm:text-base"><Linked text={bio} /></p>
            ) : (
              <Nothing text="No bio" emote="SHRUGSTINY" size={0.6} />
            )}
          </div>
          <Signature svg={p.signatureSvg} className={free ? "h-16" : "max-h-56 min-h-0 flex-1 basis-0"} />
        </>
      )}
    </div>
  );
}

/** Their destiny.gg flairs, as icons. The name shows on hover; a click or tap writes it beside the icon. */
function Flairs({ flairs }: { flairs: Flair[] }) {
  const [named, setNamed] = useState<string | null>(null);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {flairs.map((f) => (
        <button
          key={f.label}
          type="button"
          className="flex cursor-pointer items-center gap-1 text-xs font-bold whitespace-nowrap"
          title={f.label}
          aria-label={f.label}
          onClick={() => setNamed(named === f.label ? null : f.label)}
        >
          <img src={f.image} alt="" className="h-[22px] w-auto" />
          {named === f.label && f.label}
        </button>
      ))}
    </span>
  );
}

/** Their most used emotes this year, side by side when there's room. */
function TopEmotes({ year }: { year: ChatYear }) {
  return (
    <Tile label="Most used emotes in 2026">
      <ol className="mt-1 grid gap-x-4 gap-y-1 @md:grid-cols-3">
        {year.emotes.map(([name, uses]) => (
          <li key={name} className="flex min-w-0 items-center gap-2 font-semibold">
            <span className="flex w-14 shrink-0 justify-center overflow-hidden">
              <Emote name={name} size={0.7} title="" />
            </span>
            <span className="min-w-0 @max-md:flex @max-md:grow @max-md:justify-between @max-md:gap-2">
              <span className="block truncate">{name}</span>
              <span className="block text-sm tabular-nums" style={{ color: "var(--muted)" }}>
                {uses.toLocaleString("en-US")}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Tile>
  );
}

/**
 * A chatter's whole profile (the vote page's dialog, and picking among equals).
 * A band tinted by their team
 * (emote, name, their tier as a stamp, profile link), then coloured tiles. The tiles go in
 * a row of two when the card is wide enough (a container query), else
 * stack, so groups of equals in columns still fit.
 */
export function MatchCard({ chatter }: { chatter: Chatter }) {
  const p = useProfile(chatter.profile);
  const team = teamOf(p?.team ?? null);
  const tier = tierOf(p?.tier ?? null);
  const bio = bioOf(p?.bio);
  const years = p?.memberSince ? yearsSince(p.memberSince) : null;
  const hue = team?.color ?? "var(--primary)";
  return (
    <div className="@container min-w-0 space-y-3">
      <div className="flex items-center gap-4 rounded-[18px] border-2 p-3" style={{ background: tint(hue, 22), borderColor: tint(hue, 50) }}>
        <div className="rank-bob flex h-20 min-w-20 max-w-48 shrink-0 items-center justify-center overflow-hidden">
          <Face chatter={chatter} size={2.2} />
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-2xl font-black leading-tight @sm:text-3xl [overflow-wrap:anywhere]">{chatter.name}</span>
            {tier && (
              <span
                className="-rotate-6 rounded-md border-2 px-1.5 text-xs font-black whitespace-nowrap uppercase"
                style={{ color: ink(tier.color), borderColor: "currentColor" }}
                title={`Tier ${tier.n} subscriber`}
              >
                Tier {tier.n}
              </span>
            )}
            {/* `?.`: a profile the browser kept from before flairs has none. */}
            {!!p?.chat?.flairs?.length && <Flairs flairs={p.chat.flairs} />}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {p?.photoUrl && <img src={p.photoUrl} alt="" title="Profile photo" className="h-7 w-7 rounded-full object-cover" />}
            {p?.url && (
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-bold underline" onClick={(e) => e.stopPropagation()}>
                destiny.gg profile ↗
              </a>
            )}
            <WrappedLink url={p?.wrappedUrl} />
            {chatter.emote && (
              <span className="font-semibold" style={{ color: "var(--muted)" }}>
                · <Trademark />: <b>{chatter.emote}</b>
              </span>
            )}
          </div>
        </div>
      </div>
      {p === undefined && <p className="text-sm font-semibold" style={{ color: "var(--muted)" }}>Loading the profile…</p>}
      {p === null && (
        <Tile label="Profile">
          <Nothing text="No destiny.gg profile found under this name." emote="Hmm" />
        </Tile>
      )}
      {p && (
        <>
          <div className="grid gap-2 @sm:grid-cols-2">
            <Tile label="Team" color={team?.color}>
              {team ? (
                <div className="flex items-center gap-2 text-xl font-black" style={{ color: ink(team.color) }}>
                  {team.emote && <Emote name={team.emote} size={0.8} title="" />}
                  {team.name}
                </div>
              ) : (
                <div className="font-bold" style={{ color: "var(--muted)" }}>
                  No team
                </div>
              )}
            </Tile>
            <Tile label="Member since" color="var(--header)">
              <div className="hand text-2xl font-bold leading-none">{years === null ? "?" : yearsText(years)}</div>
              <div className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
                {p.memberSince ?? "Unknown"}
              </div>
            </Tile>
          </div>
          {p.chat && <TopEmotes year={p.chat} />}
          <Tile label="Bio">
            {bio ? (
              <p className="whitespace-pre-line font-semibold [overflow-wrap:anywhere]"><Linked text={bio} /></p>
            ) : (
              <Nothing text="No bio" emote="SHRUGSTINY" size={0.8} />
            )}
          </Tile>
          <Tile label="Signature">
            {p.signatureSvg ? (
              <div
                className="relative mt-1 h-20 [&_svg]:absolute [&_svg]:inset-0 [&_svg]:h-full [&_svg]:w-full"
                style={{ color: "var(--text)" }}
                // Rebuilt by the server from path data only (src/server/dgg-profile.ts).
                dangerouslySetInnerHTML={{ __html: p.signatureSvg }}
              />
            ) : (
              <div className="flex h-20 items-center justify-center">
                <Nothing text="No signature" emote="Hmm" size={0.9} />
              </div>
            )}
          </Tile>
        </>
      )}
    </div>
  );
}

/**
 * The final list: places shared by equals (1, 2, 2, 4), each one's points, and
 * who didn't make it.
 */
export function Final({ result, byId, top, title }: { result: Ranking; byId: Map<string, Chatter>; top: number; title?: string }) {
  const rows = points(result, top).map((r) => ({ place: r.place, ids: r.group, points: r.points }));
  const shown = new Set(result.flat());
  const rest = [...byId.values()].filter((c) => !shown.has(c.id)).sort((a, b) => a.name.localeCompare(b.name));
  const pts = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0$/, "")} point${n === 1 ? "" : "s"}`;
  const text = rows
    .map((r) => `${r.place}. ${r.ids.map((id) => byId.get(id)!.name).join(" = ")} (${pts(r.points)}${r.ids.length > 1 ? " each" : ""})`)
    .join("\n");
  const [copied, setCopied] = useState(false);
  return (
    <section className="cozy-panel space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black">{title ?? `Your top ${top}`}</h2>
        <span className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
          Points: {top} for 1st down to 1 for {top}th. Equals share the points of the places they take.
        </span>
        <button
          type="button"
          className="cozy-btn ml-auto"
          onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
        >
          {copied ? "Copied" : "Copy as text"}
        </button>
      </div>
      <ol className="space-y-1.5">
        {rows.map((r) => (
          <li
            key={r.ids[0]}
            className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 rounded-[14px] px-2 py-1.5"
          >
            <span className="hand text-right text-2xl font-bold" style={{ color: "var(--muted)" }}>
              {r.place}
            </span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {r.ids.map((id, i) => {
                const c = byId.get(id)!;
                return (
                  <span key={id} className="flex items-center gap-2">
                    {i > 0 && <span className="font-black" style={{ color: "var(--muted)" }}>=</span>}
                    <span className="flex h-8 w-11 items-center justify-center overflow-hidden rounded-md" style={{ background: "var(--cream)" }}>
                      <Face chatter={c} size={0.85} />
                    </span>
                    <span className="font-extrabold">{c.name}</span>
                  </span>
                );
              })}
            </span>
            <span className="text-sm font-bold tabular-nums" style={{ color: "var(--muted)" }}>
              {pts(r.points)}
              {r.ids.length > 1 && " each"}
            </span>
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <p className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
          Not in your top {top} ({rest.length}): {rest.map((c) => c.name).join(", ")}.
        </p>
      )}
    </section>
  );
}

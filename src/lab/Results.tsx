import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import rough from "roughjs";
import { annotate } from "rough-notation";
import { type Levels, type Source, music, useFrame } from "@/lab/music";
import { cssVar, reducedMotion } from "@/lab/sketch";
import type { RunoffRound } from "@/lib/voting";

export type Result = { id: string; title: string; count: number; percentage: number; isWinner: boolean };
/**
 * `unit: "points"` for a top 10 by points (the wildcards): `count` is then
 * points, and `total` ballots. Ranked: `count` is first choices, and the
 * winner comes from the runoff (`rounds`).
 */
export type Award = {
  id: string;
  title: string;
  total: number;
  results: Result[];
  unit?: "points";
  ranked?: boolean;
  rounds?: RunoffRound[] | null;
};

/** A bar's label: "123 · 45.6%", or for points "123.5 points". */
export const amountLabel = (award: Pick<Award, "unit" | "total">, v: number, percentage?: number) =>
  award.unit === "points"
    ? `${Number.isInteger(v) ? v.toLocaleString() : v.toFixed(1)} points`
    : `${Math.round(v).toLocaleString()} · ${(percentage ?? (v / Math.max(1, award.total)) * 100).toFixed(1)}%`;

/** What a percentage is of, said next to it. */
export const shareOf = (award: Pick<Award, "ranked">) => (award.ranked ? "of first choices" : "of the votes");

/** Rows on the board at most; an award with more shows its top ones and a note for the rest. */
export const BOARD_MAX = 10;
/** The longest board that's shown whole. */
const BOARD_WHOLE = 12;

/**
 * The award as the board reveals it: a points award, or any with more than
 * a dozen nominees, is cut to its top 10 (`rest` say how many more there
 * are). Everything else is whole.
 */
export function boardOf(award: Award): { award: Award; rest: number } {
  const n = award.results.length;
  if (award.unit !== "points" && n <= BOARD_WHOLE) return { award, rest: 0 };
  if (n <= BOARD_MAX) return { award, rest: 0 };
  const top = [...award.results].sort((a, b) => b.count - a.count).slice(0, BOARD_MAX);
  return { award: { ...award, results: top }, rest: n - BOARD_MAX };
}

/** A ranked award decided over more than one round: the board leaves the winner to the runoff. */
export const decidedByRunoff = (award: Award) => Boolean(award.ranked && award.rounds && award.rounds.length > 1);

/** Every award's results, from the admin preview (so it works before voting closes). */
export function loadResults(): Promise<Award[]> {
  // A failed answer throws (the big screen tries again) rather than reading as "no votes yet".
  return fetch("/api/vote/results?preview=1")
    .then((r) => {
      if (!r.ok) throw new Error(`results: ${r.status}`);
      return r.json();
    })
    .then((data: any[]) =>
      data.map((c) => ({
        id: c.categoryId,
        title: c.categoryTitle,
        total: c.totalVotes,
        ...(c.votingStyle === "points" ? { unit: "points" as const } : {}),
        ranked: c.votingStyle === "ranked",
        rounds: c.runoff?.rounds ?? null,
        results: c.options.map((o: any) => ({
          id: o.id,
          title: o.title,
          count: c.votingStyle === "points" ? o.points : o.count,
          percentage: o.percentage,
          isWinner: o.isWinner,
        })),
      })),
    );
}

const ROW_H = 46;
/** Rows on a long board (more than eight), so ten fit on a short screen. */
const ROW_H_TIGHT = 38;
const BAR_H = 26;
/** The box drawn round a bar once its scribble is done. */
const BOX_MS = 650;
/** A beat between one bar finishing (and sliding into place) and the next starting. */
const PAUSE_MS = 900;

// ---- Timing of one bar's scribble.

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** How a bar's value grows over time: a quick scribble that eases out. */
function plan(count: number): { ms: number; at: (ms: number) => number } {
  const ms = 1100 + Math.min(900, count * 4);
  return { ms, at: (t) => count * easeOut(Math.min(1, t / ms)) };
}

/**
 * The last two, revealed together: their bars grow side by side and take
 * turns in the lead (five swaps), level again at the end of the race; then
 * the runner-up stops at its count and the winner pulls ahead to its own.
 * The lead's sway is kept small enough that neither bar ever shrinks.
 */
function duelPlan(top: number, second: number): { ms: number; at: [(ms: number) => number, (ms: number) => number] } {
  const race = 5200;
  const settleSecond = 900;
  const settleTop = 1600;
  const level = second * 0.88;
  const sway = second * 0.045;
  const during = (t: number, sign: number) => level * (t / race) + sign * sway * Math.sin((2 * Math.PI * 2.5 * t) / race) * Math.min(1, t / 600);
  const after = (t: number, from: number, to: number, ms: number) => from + (to - from) * easeInOut(Math.min(1, t / ms));
  return {
    ms: race + settleTop,
    at: [
      (t) => (t < race ? during(t, 1) : after(t - race, level, top, settleTop)),
      (t) => (t < race ? during(t, -1) : after(t - race, level, second, settleSecond)),
    ],
  };
}

/** Shuffle with a seed from the award, so the order is the same every time. */
function scrambled<T>(items: T[], seedText: string) {
  let seed = [...seedText].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) || 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

type Phase = "hidden" | "scribble" | "box" | "done";
type RowState = { v: number; phase: Phase };
type RowEls = {
  clip: SVGRectElement | null;
  fill: SVGGElement | null;
  outline: SVGGElement | null;
  count: HTMLSpanElement | null;
  unit: HTMLSpanElement | null;
  share: HTMLSpanElement | null;
  name: HTMLSpanElement | null;
};

/**
 * One award's results reveal on the big screen, up to `target` rows, one at a time, drawn like a person would:
 * - The rows start in a scrambled order (seeded by the award, so the preview
 *   and the stream match) and nominees are revealed from last place up.
 * - Each bar is scribbled in from left to right, then a box is drawn round it,
 *   then the row slides into its ranked place, so it ends sorted.
 * - The longest bar so far fills the width, so earlier bars squish as bigger
 *   ones come in, and the winner's length is no giveaway.
 * - First and second place are revealed together: they trade the lead a few
 *   times, then the winner pulls ahead. The winner's colour only shows once
 *   it's settled, so the bars don't give it away.
 * - In a ranked award decided by the runoff, the bars are first choices
 *   only, so no winner is marked here: the runoff (`Runoff`) does that.
 */
export function Board({
  award,
  target,
  instant = false,
  onWinner,
  onFinished,
}: {
  award: Award;
  target: number;
  /** Start finished, every row drawn and in place (after an announcer video). */
  instant?: boolean;
  onWinner: (el: HTMLElement) => void;
  /** Once every row is drawn and in place. */
  onFinished?: () => void;
}) {
  const n = award.results.length;
  const crown = !decidedByRunoff(award);
  const rowH = n > 8 ? ROW_H_TIGHT : ROW_H;
  // Last place first: the order they're revealed in.
  const [byRank] = useState(() => [...award.results].sort((a, b) => a.count - b.count));
  const [start] = useState(() => scrambled(award.results.map((r) => r.id), award.id));
  /** How many have finished (drawn, boxed and slid into place). */
  const [done, setDone] = useState(instant ? n : 0);
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;
  useEffect(() => {
    if (n > 0 && done === n) finishedRef.current?.();
  }, [done, n]);
  const state = useRef(
    new Map(award.results.map((r) => [r.id, (instant ? { v: r.count, phase: "done" } : { v: 0, phase: "hidden" }) as RowState])),
  );
  const els = useRef(new Map<string, RowEls>());
  const [barW, setBarW] = useState(0);
  const measure = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  /** Bumped when a pause ends, to start the next reveal. */
  const [wake, setWake] = useState(0);
  /** Which wobble the boxes round the bars are on: the next one on each beat of the music. */
  const wobble = useRef(1);
  /** The row being scribbled, so its placeholder dashes go as it starts. */
  const [active, setActive] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = measure.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setBarW(el.offsetWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Slots: finished rows sorted best first at the top; the rest keep their
  // scrambled order underneath.
  const finished = byRank.slice(0, done);
  const settled = done === n;
  const finishedIds = new Set(finished.map((r) => r.id));
  const slots = [
    ...[...finished].sort((a, b) => b.count - a.count).map((r) => r.id),
    ...start.filter((id) => !finishedIds.has(id)),
  ];

  /** Draw every bar at its current value; the longest so far fills the width. */
  const paint = useCallback(() => {
    if (barW === 0) return;
    const values = [...state.current.values()].filter((s) => s.phase !== "hidden").map((s) => s.v);
    const most = Math.max(1, ...values);
    for (const r of award.results) {
      const s = state.current.get(r.id)!;
      const e = els.current.get(r.id);
      if (!e) continue;
      const w = s.phase === "hidden" ? 0 : Math.max(s.v > 0 ? 4 : 0, (s.v / most) * (barW - 8));
      e.clip?.setAttribute("width", String(w));
      // The number on the left, its unit on the right, so the units line up
      // down the board while the numbers count up.
      if (e.count && e.unit) {
        if (s.phase === "hidden") {
          e.count.textContent = "?";
          e.unit.textContent = "";
        } else if (award.unit === "points") {
          const v = Math.round(s.v * 2) / 2;
          e.count.textContent = Number.isInteger(v) ? v.toLocaleString() : v.toFixed(1);
          e.unit.textContent = v === 1 ? "point" : "points";
        } else {
          const v = Math.round(s.v);
          e.count.textContent = v.toLocaleString();
          e.unit.textContent = v === 1 ? "vote" : "votes";
        }
      }
      if (e.share) {
        e.share.textContent =
          s.phase === "hidden" || award.unit === "points" ? "" : `${((s.v / Math.max(1, award.total)) * 100).toFixed(1)}% ${shareOf(award)}`;
      }
      // The box follows the bar's length as later bars squish it, and
      // wobbles on the beat like the other drawn frames.
      if (e.outline && (s.phase === "box" || s.phase === "done")) {
        const last = Number(e.outline.dataset.w ?? -1);
        const seed = r.id.length * 7 + 3 + wobble.current * 101;
        if (Math.abs(last - w) > 0.5 || Number(e.outline.dataset.seed) !== seed) {
          e.outline.replaceChildren(
            rough.svg(e.outline.ownerSVGElement!).rectangle(3, 4, Math.max(4, w), BAR_H, {
              seed,
              roughness: 1.2,
              bowing: 1,
              strokeWidth: 2.2,
              stroke: "currentColor",
            }),
          );
          e.outline.dataset.w = String(w);
          e.outline.dataset.seed = String(seed);
        }
      }
    }
  }, [award, barW]);

  const onBeat = useCallback(
    (levels: Record<Source, Levels>) => {
      if (!levels.map.beat || music.isDucked || reducedMotion()) return;
      wobble.current = (wobble.current % 3) + 1;
      paint();
    },
    [paint],
  );
  useFrame(onBeat);

  // The scribble fill of every bar, drawn once at full width and revealed
  // through a clip as the bar grows.
  useEffect(() => {
    if (barW === 0) return;
    for (const r of award.results) {
      const e = els.current.get(r.id);
      if (!e?.fill) continue;
      const svg = e.fill.ownerSVGElement!;
      e.fill.replaceChildren(
        rough.svg(svg).rectangle(3, 4, barW - 8, BAR_H, {
          seed: r.id.length * 13 + r.count,
          roughness: 1.3,
          stroke: "none",
          fill: "currentColor",
          fillStyle: crown && r.isWinner && settled ? "cross-hatch" : "hachure",
          hachureGap: 6,
          fillWeight: 1.6,
        }),
      );
      if (e.outline) delete e.outline.dataset.w;
    }
    paint();
  }, [award, barW, paint, settled, crown]);

  // Started finished: the winner is circled straight away.
  useEffect(() => {
    if (!instant || !crown || barW === 0) return;
    const winner = award.results.find((r) => r.isWinner);
    const name = winner && els.current.get(winner.id)?.name;
    if (!name) return;
    const a = annotate(name, { type: "circle", color: cssVar("--coral"), strokeWidth: 3, padding: 10, animationDuration: 800 });
    const t = setTimeout(() => {
      a.show();
      onWinner(name);
    }, 300);
    return () => {
      clearTimeout(t);
      a.remove();
    };
    // Once, when the board can be measured.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barW > 0]);

  // Work through the reveals one at a time until `target` are done; the last
  // two go together, as soon as either is asked for.
  useEffect(() => {
    if (busy.current || done >= target || barW === 0) return;
    busy.current = true;
    const duel = n >= 2 && done === n - 2;
    const rows = duel ? [byRank[n - 1]!, byRank[n - 2]!] : [byRank[done]!];
    const final = done + rows.length === n;
    const timing = duel
      ? (() => {
          const d = duelPlan(rows[0]!.count, rows[1]!.count);
          return { ms: d.ms, at: d.at };
        })()
      : (() => {
          const p = plan(rows[0]!.count);
          return { ms: p.ms, at: [p.at] };
        })();
    const states = rows.map((r) => state.current.get(r.id)!);
    for (const s of states) {
      s.phase = "scribble";
      s.v = 0;
    }
    setActive(rows.map((r) => r.id).join(" "));
    const timers: ReturnType<typeof setTimeout>[] = [];
    const began = performance.now();
    const tick = (now: number) => {
      const t = now - began;
      // Never backwards: a scribble only grows.
      states.forEach((s, i) => (s.v = Math.max(s.v, timing.at[i]!(t))));
      paint();
      if (t < timing.ms) {
        requestAnimationFrame(tick);
        return;
      }
      states.forEach((s, i) => {
        s.v = rows[i]!.count;
        s.phase = "box";
      });
      paint();
      // Then the box round each, drawn like a pen.
      for (const r of rows) {
        els.current.get(r.id)?.outline?.querySelectorAll("path").forEach((p) => {
          const length = p.getTotalLength();
          p.style.strokeDasharray = `${length}`;
          p.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: BOX_MS, easing: "ease-in-out" });
        });
      }
      timers.push(
        setTimeout(() => {
          for (const s of states) s.phase = "done";
          setDone((d) => d + rows.length);
          for (const r of rows) {
            const name = els.current.get(r.id)?.name;
            if (!final || !crown || !r.isWinner || !name) continue;
            const a = annotate(name, { type: "circle", color: cssVar("--coral"), strokeWidth: 3, padding: 10, animationDuration: 800 });
            timers.push(
              setTimeout(() => {
                a.show();
                onWinner(name);
              }, 700),
            );
          }
          // After a pause, on to the next one (if there's one to reveal).
          timers.push(
            setTimeout(() => {
              busy.current = false;
              setWake((w) => w + 1);
            }, PAUSE_MS),
          );
        }, BOX_MS),
      );
    };
    // A reveal runs to the end; only a new Board (Start over, another award)
    // stops one midway, and that throws this one's elements away.
    requestAnimationFrame(tick);
  }, [done, target, barW, byRank, n, paint, onWinner, wake, crown]);

  return (
    <div className={`relative ${n > 8 ? "mt-4" : "mt-8"}`} style={{ height: n * rowH }}>
      {award.results.map((r) => {
        const slot = slots.indexOf(r.id);
        const colour = crown && r.isWinner && settled ? "var(--coral)" : "var(--primary-shadow)";
        const e = els.current.get(r.id) ?? { clip: null, fill: null, outline: null, count: null, unit: null, share: null, name: null };
        els.current.set(r.id, e);
        const hidden = state.current.get(r.id)!.phase === "hidden" && !active?.split(" ").includes(r.id);
        return (
          <div
            key={r.id}
            className="absolute inset-x-0 grid grid-cols-[minmax(8rem,14rem)_1fr_9.5rem] items-center gap-4"
            style={{ height: rowH, transform: `translateY(${slot * rowH}px)`, transition: "transform 700ms cubic-bezier(.3,.7,.3,1)" }}
          >
            <span className="truncate text-right font-extrabold">
              <span ref={(el) => void (e.name = el)} className="inline-block">
                {r.title}
              </span>
            </span>
            <div ref={slot === 0 ? measure : undefined} className="relative" style={{ height: BAR_H + 8 }}>
              {hidden && (
                <div className="absolute top-1/2 left-1 right-4 border-t-2 border-dashed opacity-40" style={{ borderColor: "var(--muted)" }} />
              )}
              <svg aria-hidden className="absolute inset-0 h-full w-full overflow-visible" style={{ color: colour }}>
                <defs>
                  <clipPath id={`clip-${award.id}-${r.id}`}>
                    <rect ref={(el) => void (e.clip = el)} x={0} y={-4} width={0} height={BAR_H + 16} />
                  </clipPath>
                </defs>
                <g ref={(el) => void (e.fill = el)} clipPath={`url(#clip-${award.id}-${r.id})`} />
                <g ref={(el) => void (e.outline = el)} />
              </svg>
            </div>
            {/* The count, and under it what the percentage is of. */}
            <span className="flex flex-col leading-none">
              <span className="hand flex items-baseline justify-between gap-2 text-xl font-bold tabular-nums">
                <span ref={(el) => void (e.count = el)}>?</span>
                <span ref={(el) => void (e.unit = el)} />
              </span>
              <span ref={(el) => void (e.share = el)} className="text-xs font-bold tabular-nums" style={{ color: "var(--muted)" }} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

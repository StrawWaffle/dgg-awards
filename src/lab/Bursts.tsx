import { type ReactNode, useCallback, useRef, useState } from "react";
import { Emote } from "@/lab/Emote";

type Burst = { id: number; emote: string; x: number; y: number; dx: number; rot: number; delay: number; size: number; ms: number };

/**
 * Emotes that pop up from a point, rise and fade: the reaction to doing
 * something. Returns the layer to render (inside a `relative` box) and a
 * function to fire a burst at coordinates within it; `ms` is how long each
 * emote takes to rise and fade, `spread` how wide they fan out (1 is the
 * usual). They're cut off at the box's edges, unless `spill`: then they rise
 * higher, out of its top and over whatever is there.
 */
export function useBursts({ spill = false } = {}): [
  ReactNode,
  (emote: string, x: number, y: number, count?: number, ms?: number, spread?: number) => void,
] {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const nextId = useRef(0);
  const fire = useCallback((emote: string, x: number, y: number, count = 5, ms = 1600, spread = 1) => {
    const added = Array.from({ length: count }, (_, i) => ({
      id: nextId.current++,
      emote,
      x: x + (Math.random() - 0.5) * 40 * spread,
      y,
      dx: (Math.random() - 0.5) * 160 * spread,
      rot: (Math.random() - 0.5) * 40,
      delay: i * 70,
      size: 0.9 + Math.random() * 0.6,
      ms,
    }));
    setBursts((b) => [...b.slice(-60), ...added]);
    setTimeout(() => setBursts((b) => b.filter((x) => !added.includes(x))), ms + 400 + count * 70);
  }, []);
  const layer = (
    // Above the cards and buttons it's fired from.
    <div className={`pointer-events-none absolute inset-0 ${spill ? "z-[100] overflow-x-clip overflow-y-visible" : "z-40 overflow-hidden"}`} aria-hidden>
      {bursts.map((b) => (
        <div
          key={b.id}
          className="lab-burst"
          style={
            {
              left: b.x,
              top: b.y,
              animationDelay: `${b.delay}ms`,
              animationDuration: `${b.ms}ms`,
              "--dx": `${b.dx}px`,
              "--rot": `${b.rot}deg`,
              ...(spill ? { "--rise": "-340px" } : {}),
            } as React.CSSProperties
          }
        >
          <Emote name={b.emote} size={b.size} title="" />
        </div>
      ))}
    </div>
  );
  return [layer, fire];
}

/** Where to fire from: the centre-top of the clicked element, within `box`. */
export function originOf(event: React.MouseEvent, box: HTMLElement | null) {
  const target = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const frame = box?.getBoundingClientRect() ?? { left: 0, top: 0 };
  return [target.left - frame.left + target.width / 2 - 20, target.top - frame.top] as const;
}

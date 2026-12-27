import { useEffect, useRef, useState } from "react";
import { useBursts } from "@/lab/Bursts";
import { Emote } from "@/lab/Emote";
import { Sketch } from "@/lab/sketch";
import { type VotingStep, anyClosed, nextOpening, openPart, roundNow, votingSteps } from "@/lib/rounds";
import { siteDay, siteWeekday } from "@/lib/zoned";
import type { SiteConfig } from "@/site/Site";

type Phase = "unknown" | "before" | "open" | "closed" | "results";

/** Seconds since 1970 (the settings' format) to a time, or null. */
const timeOf = (s?: string) => (s && Number(s) > 0 ? Number(s) * 1000 : null);

/** Days, hours, minutes and seconds until `ms`. */
function split(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [
    { n: Math.floor(s / 86400), unit: "days" },
    { n: Math.floor((s % 86400) / 3600), unit: "hours" },
    { n: Math.floor((s % 3600) / 60), unit: "minutes" },
    { n: s % 60, unit: "seconds" },
  ];
}

const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });

/**
 * The front page's panel: how long until voting opens (the start time in
 * Settings), then that voting is open and for how long, then that it's closed.
 * It moves on by itself at the start, with a cheer.
 */
export function Countdown({
  config,
  onArchive,
  onVote,
  onResults,
  onChat,
}: {
  config: SiteConfig | null;
  onArchive: (e: React.MouseEvent) => void;
  onVote: (e: React.MouseEvent) => void;
  onResults: (e: React.MouseEvent) => void;
  onChat: (e: React.MouseEvent) => void;
}) {
  const [tick, setTick] = useState(Date.now());
  const now = tick + (config?.clock ?? 0) * 1000;
  const box = useRef<HTMLDivElement>(null);
  const [bursts, fire] = useBursts();
  useEffect(() => {
    const t = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const mainStart = timeOf(config?.startTime);
  const mainEnd = timeOf(config?.endTime);
  const year = config?.awardYear;
  // Rounds (the DGGer wildcards and group stage) open before the main vote,
  // each with its own dates: the countdown goes to whichever opens next.
  const rounds = config?.rounds ?? [];
  const round = config?.viewingMode === "voting" ? roundNow(rounds, now / 1000) : undefined;
  const next = config ? nextOpening(config, rounds, now / 1000) : null;
  const mainOpen = !!mainStart && now >= mainStart && !(mainEnd && now >= mainEnd);
  const start = next ? next.at * 1000 : mainStart;
  // In a round whose awards open a day each (DGGer's groups), the one open now.
  const part = round ? openPart(round, now / 1000) : undefined;
  const end = part ? part.closesAt * 1000 : mainEnd;
  const phase: Phase =
    config?.viewingMode === "reviewing"
      ? "results"
      : !config || !start
        ? "unknown"
        : round || (mainOpen && config.viewingMode === "voting")
          ? "open"
          : next
            ? "before"
            : mainEnd && now >= mainEnd
              ? "closed"
              : // The dates have started but the site isn't in voting mode
                // (still locked): the vote isn't open, whatever the dates say.
                config.viewingMode === "voting"
                ? "open"
                : "unknown";
  // The year's voting step by step (StrawWaffle, 2026-12-23: people didn't know
  // what they were voting for now, and when the rest opens).
  const steps = config && (phase === "before" || phase === "open") ? votingSteps(config, rounds, now / 1000) : [];
  const step = phase === "open" ? steps.find((s) => s.state === "now") : undefined;
  const mainDay = steps.find((s) => s.kind === "main" && s.state !== "now")?.opensAt;
  /** What opens next, or what's open: a round's name, or the main vote. */
  const opening = next?.name ?? null;

  // A cheer when the countdown runs out with the page open.
  const last = useRef<Phase | null>(null);
  useEffect(() => {
    if (last.current === "before" && phase === "open" && box.current) {
      const w = box.current.clientWidth;
      fire("CHEERSTINY", w / 2 - 60, 120, 10);
      setTimeout(() => fire("Klappa", w / 2 + 40, 120, 8), 250);
    }
    last.current = phase;
  }, [phase, fire]);

  return (
    <Sketch pad={5} radius={26} strokeWidth={3} boil roughness={1.5}>
      <div ref={box} className="relative space-y-6 overflow-hidden rounded-[24px] px-6 py-10 text-center sm:px-10" style={{ background: "var(--panel)" }}>
        {bursts}
        <h1 className="text-4xl font-black sm:text-5xl">The DGG Awards{year ? ` ${year}` : ""}</h1>

        {config === null && <p className="font-semibold">Loading…</p>}

        {config && phase === "unknown" && (
          <p className="flex items-center justify-center gap-3 text-xl font-bold">
            <Emote name="PepoG" size={1.1} title="" /> Voting dates are coming soon.
          </p>
        )}

        {phase === "before" && start && (
          <div className="space-y-4">
            <p className="text-xl font-bold">{opening ? `${opening} voting opens in` : "Voting opens in"}</p>
            <Clock ms={start - now} />
            <p className="font-semibold" style={{ color: "var(--muted)" }}>
              {when(start)}
            </p>
          </div>
        )}

        {phase === "open" && (
          <div className="space-y-4">
            <p className="flex items-center justify-center gap-3 text-2xl font-black">
              <Emote name="CHEERSTINY" size={1.1} title="" /> {part ? `${part.name}: voting is open!` : "Voting is open!"}
            </p>
            {step && step.kind !== "main" && step.kind !== "round" && (
              <p className="mx-auto max-w-xl font-semibold text-balance">
                {step.kind === "wildcards"
                  ? "Pick the chatters who deserve a chance to become DGGer of the Year. This is the first vote of three."
                  : "Pick the chatters who should go through to the DGGer of the Year final. A new group opens each day."}
                {mainDay ? ` Voting on the other awards opens ${siteDay(mainDay)}.` : ""}
              </p>
            )}
            <a className="cozy-btn primary text-lg" href="/vote" onClick={onVote}>
              Vote now
            </a>
            {end && (
              <div className="space-y-2 pt-2">
                <p className="font-bold">Voting closes in</p>
                <Clock ms={end - now} small />
              </div>
            )}
          </div>
        )}

        {phase === "results" && (
          <div className="space-y-4">
            <p className="flex items-center justify-center gap-3 text-2xl font-black">
              <Emote name="CHEERSTINY" size={1.1} title="" /> The winners are in!
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <a className="cozy-btn primary text-lg" href="/results" onClick={onResults}>
                See the results
              </a>
              <a className="cozy-btn text-lg" href="/chat" onClick={onChat}>
                The year in DGG chat
              </a>
            </div>
          </div>
        )}

        {phase === "closed" && (
          <p className="flex items-center justify-center gap-3 text-xl font-bold">
            <Emote name="Klappa" size={1.1} title="" /> Voting has closed. The winners are revealed on stream.
          </p>
        )}

        {steps.length > 0 && anyClosed(rounds, now / 1000) && (
          <a className="cozy-btn" href="/results" onClick={onResults}>
            See the wildcard and group results
          </a>
        )}

        {steps.length > 0 && <Steps steps={steps} now={now / 1000} />}

        <div className="pt-2">
          <a href="/2025" onClick={onArchive} className={`cozy-btn ${phase === "open" || phase === "results" ? "" : "primary"}`}>
            {phase === "open" || phase === "results" ? "Last year's results" : "Meanwhile, check out last year's results →"}
          </a>
        </div>
      </div>
    </Sketch>
  );
}

/** "Dec 26", or "Dec 26 – 30" over several days: the days announced, midnight to midnight in Miami. */
function days(opensAt: number, closesAt: number | null) {
  const from = siteDay(opensAt, "short");
  const to = closesAt ? siteDay(closesAt, "short") : from;
  if (from === to) return from;
  const [month, day] = to.split(" ");
  return from.startsWith(`${month} `) ? `${from} – ${day}` : `${from} – ${to}`;
}

const about: Record<VotingStep["kind"], string> = {
  wildcards: "Everyone makes a top 10 of chatters. The top 5 overall join the groups.",
  groups: "One group a day, open that day only. The top 2 of each go through to the final.",
  round: "",
  main: "Vote on every other award, and on the DGGer of the Year final.",
};

/** What's voted on when, with where we are now. */
function Steps({ steps, now }: { steps: VotingStep[]; now: number }) {
  const rows = [
    ...steps.map((s) => ({ key: s.name, name: s.name, when: days(s.opensAt, s.closesAt), text: about[s.kind], state: s.state, parts: s.parts })),
    { key: "results", name: "Results", when: "After that", text: "Destiny shows the winners on stream.", state: "later" as const, parts: [] },
  ];
  return (
    <section className="mx-auto max-w-xl space-y-3 pt-2 text-left">
      <h2 className="text-center text-xl font-black">How the voting works</h2>
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li
            key={r.key}
            aria-current={r.state === "now" ? "step" : undefined}
            className="grid grid-cols-[2rem_1fr] gap-3 rounded-2xl border-2 px-4 py-3"
            style={{
              background: r.state === "now" ? "var(--highlight)" : "var(--cream)",
              borderColor: r.state === "now" ? "var(--primary-shadow)" : "var(--panel-border)",
            }}
          >
            <span className="hand text-3xl leading-none font-bold" aria-hidden>
              {i + 1}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 className="font-extrabold">{r.name}</h3>
                {r.state === "now" && <span className="cozy-chip coral">Open now</span>}
                {r.state === "done" && <span className="cozy-chip green">Done</span>}
                {r.state === "next" && <span className="cozy-chip">Next</span>}
                <span className="ml-auto font-bold tabular-nums">{r.when}</span>
              </div>
              {r.text && (
                <p className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
                  {r.text}
                </p>
              )}
              {r.parts.length > 0 && r.state !== "done" && (
                // A line a day, so it's plain that each has its own.
                <ul className="mt-2 border-t-2" style={{ borderColor: "var(--panel-border)" }}>
                  {r.parts.map((p) => {
                    const open = r.state === "now" && now >= p.opensAt && now <= p.closesAt;
                    const over = now > p.closesAt;
                    const oneDay = siteDay(p.opensAt) === siteDay(p.closesAt);
                    return (
                      <li
                        key={p.title}
                        aria-current={open ? "date" : undefined}
                        className={`flex min-h-9 items-center gap-3 border-b-2 py-1 text-sm last:border-b-0 last:pb-0 ${open ? "font-extrabold" : "font-semibold"}`}
                        style={{ borderColor: "var(--panel-border)", color: over ? "var(--muted)" : undefined }}
                      >
                        <span className="w-24 shrink-0 tabular-nums">{oneDay ? siteWeekday(p.opensAt) : days(p.opensAt, p.closesAt)}</span>
                        <span>{p.title.replace(/^DGGer /, "")}</span>
                        {open && <span className="cozy-chip coral ml-auto">Open now</span>}
                        {over && <span className="ml-auto">Closed</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="text-center text-sm font-semibold" style={{ color: "var(--muted)" }}>
        Voting days run midnight to midnight, Miami time.
      </p>
    </section>
  );
}

/** The countdown digits, in handwriting, a box per unit. */
function Clock({ ms, small = false }: { ms: number; small?: boolean }) {
  return (
    <div className={`flex flex-wrap justify-center ${small ? "gap-2 sm:gap-3" : "gap-3"}`} role="timer" aria-live="off">
      {split(ms).map(({ n, unit }) => (
        <div
          key={unit}
          className={`rounded-2xl border-2 ${small ? "w-16 py-2 sm:w-20" : "w-24 py-3 sm:w-28"}`}
          style={{ background: "var(--cream)", borderColor: "var(--panel-border)", boxShadow: "0 4px 0 var(--cream-shadow)" }}
        >
          <div className={`hand font-bold tabular-nums ${small ? "text-3xl" : "text-5xl"}`}>{String(n).padStart(2, "0")}</div>
          <div className="text-xs font-bold" style={{ color: "var(--muted)" }}>
            {unit}
          </div>
        </div>
      ))}
    </div>
  );
}

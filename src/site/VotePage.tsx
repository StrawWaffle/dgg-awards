import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { annotate } from "rough-notation";
import { originOf, useBursts } from "@/lab/Bursts";
import { type Clip, ClipPlayer, nomineeClip } from "@/lab/ClipPlayer";
import { Emote } from "@/lab/Emote";
import { RetryImg } from "@/lab/RetryImg";
import { cssVar } from "@/lab/sketch";
import { type Chatter, Final, MatchCard, TopTen, useProfile } from "@/lab/RankChatters";
import { Linked } from "@/lab/Linked";
import { DGGER, bioOf, isChatterAward, thanksFor } from "@/lib/dgger";
import { type Round, type Window, inARound, nextOpening, nextPart, votableNow, windowOf } from "@/lib/rounds";
import { type Stage, canPreview, votingStages } from "@/lib/previews";
import type { Places } from "@/lib/voting";
import { siteDay } from "@/lib/zoned";
import type { Me, SiteConfig } from "@/site/Site";
import { PointsTutorial, RankedTutorial } from "@/site/VoteTutorial";

type Nominee = { id: string; title: string; description: string; image: string | null; emote: string | null; clip: Clip | null };
type Award = {
  id: string;
  title: string;
  description: string;
  ranked: boolean;
  points: boolean;
  nominees: Nominee[];
  /** Rounds (src/lib/rounds.ts): its round, own dates, and how many a voter may rank. */
  round: string | null;
  opensAt: number | null;
  closesAt: number | null;
  rankLimit: number | null;
  /** Shown at the end, not voted on (Bonus memes): never on the vote page. */
  showcase: boolean;
};

/** The ways of voting that get how-it-works steps first (VoteTutorial.tsx). */
type Kind = "ranked" | "points";
const PASSED_KEY = "vote.explained";
function passedTutorials(): Kind[] {
  try {
    const kept = JSON.parse(localStorage.getItem(PASSED_KEY) ?? "[]");
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
}

const toAwards = (data: any[]): Award[] =>
  data
    .filter((c) => !c.hidden)
    .map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description ?? "",
      ranked: c.votingStyle === "ranked",
      // A top 10 with points: made by swiping, then comparing (TopTen).
      points: c.votingStyle === "points",
      round: c.round ?? null,
      opensAt: c.opensAt ?? null,
      closesAt: c.closesAt ?? null,
      rankLimit: c.rankLimit ?? null,
      showcase: !!c.showcase,
      nominees: c.options.map((o: any) => ({
        id: o.id,
        title: o.title,
        description: o.description ?? "",
        image: o.thumbnailUrl ?? (o.imageId ? `/Media/${o.imageId}` : null),
        emote: o.emote ?? null,
        clip: nomineeClip(o, o.title),
      })),
    }));

const seconds = (s?: string) => (s && Number(s) > 0 ? Number(s) * 1000 : null);
const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });

/**
 * Send a vote; throws the reason it wasn't taken. While the server restarts
 * for a deploy (about a second) the connection drops or Cloudflare answers
 * with a page of HTML: say it in words, not that.
 */
async function postVote(body: object, signedIn: boolean, failed: string) {
  const res = await fetch("/api/vote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return;
  if (!res || res.status >= 500) throw new Error(failed);
  // The server answers 401 both when signed out and when voting is closed.
  if (res.status === 401) throw new Error(signedIn ? "Voting isn't open right now, or your sign-in has expired: reload the page." : "Sign in to vote.");
  throw new Error((await res.text()) || failed);
}

/**
 * The voting page: one award at a time, with the ballot on the side. Pick one
 * nominee, rank several for ranked awards, or make a top 10 for points awards
 * (swipe through everyone, then compare the finalists). A pick or a ranking can be
 * changed while the award is open (the new ballot replaces the old); a top 10 is
 * final once cast. Emotes react: Klappa on a pick and
 * a cast, Skip on a skip, a cheer at the end.
 *
 * Voting happens only while it's open (Settings: voting mode and dates) and
 * signed in. Admins can go through it in the "Voting open" preview
 * (`/preview/voting/vote`; nothing is saved); without it they see what
 * visitors see. In a preview, `config` is the previewed stage's.
 */
export function VotePage({
  me,
  config,
  preview,
  onHome,
  onResults,
  previewStage = null,
}: {
  me: Me | undefined;
  config: SiteConfig | null;
  preview: boolean;
  onHome: (e: React.MouseEvent) => void;
  onResults: (e: React.MouseEvent) => void;
  /** In a preview, the stage previewed: a round's stage shows that round's awards; the main vote, the rest. */
  previewStage?: Stage | null;
}) {
  // Admins and reviewers: they preview, and read nominees and profiles from the admin routes.
  const admin = canPreview(me);
  const now = Date.now() + (config?.clock ?? 0) * 1000;
  const start = seconds(config?.startTime);
  const rounds = config?.rounds ?? [];

  const [awards, setAwards] = useState<Award[] | null | "locked">(null);
  const [voted, setVoted] = useState<Record<string, string[]>>({});
  /** Your saved votes are in: until then the ballot would start at the wrong award, and explain what you know. */
  const [votesIn, setVotesIn] = useState(false);
  const [ranking, setRanking] = useState(false);
  /** In a preview of a round with an award a day (DGGer's groups): which day's. */
  const [part, setPart] = useState(0);
  useEffect(() => {
    if (me === undefined || !config) return;
    // Admins load from the admin list, so a locked site can still be previewed.
    fetch(admin ? "/api/admin/nominees" : "/api/nominees")
      .then((r) => (r.headers.get("content-type")?.includes("json") ? r.json() : "locked"))
      .then((d) => setAwards(d === "locked" ? "locked" : toAwards(d)))
      .catch(() => setAwards([]));
    if (me && !preview) {
      fetch("/api/vote/ballots")
        .then((r) => (r.ok ? r.json() : {}))
        .then(setVoted)
        .catch(() => {})
        .finally(() => setVotesIn(true));
    } else setVotesIn(true);
  }, [me, config, admin, preview]);

  if (me === undefined || !config || awards === null || !votesIn) return <div className="cozy-panel p-8">Loading…</div>;

  // What can be voted on now, as the server decides it (src/lib/rounds.ts):
  // during a round, only its awards, on a page of their own.
  const list = awards === "locked" ? [] : awards.filter((a) => !a.showcase);
  const votable = votableNow(
    list.map((a) => ({ ...a, nominees: a.nominees.length })),
    config,
    now / 1000,
  ).map((t) => list.find((a) => a.id === t.id)!);
  const open = votable.length > 0;
  const round = votable.find((a) => inARound(a))?.round ?? null;
  const roundEnd = round ? Math.max(...votable.map((a) => windowOf({ ...a, nominees: a.nominees.length }, config).closesAt ?? 0)) * 1000 : null;
  const end = roundEnd ?? seconds(config?.endTime);
  const next = nextOpening(config, rounds, now / 1000);

  // Visitors outside voting: say when, instead of the ballot.
  if (!preview && !open) {
    const reviewing = config.viewingMode === "reviewing";
    return (
      <div className="cozy-panel mx-auto max-w-2xl space-y-4 p-8 text-center">
        <Emote name={reviewing ? "CHEERSTINY" : "PepoG"} size={1.6} title="" />
        <p className="text-2xl font-black">
          {reviewing
            ? "Voting is over: the results are out."
            : next
              ? `${next.name ? `${next.name} voting` : "Voting"} opens ${when(next.at * 1000)}.`
              : end && now >= end
                ? "Voting has closed."
                : start && now < start
                  ? `Voting opens ${when(start)}.`
                  : "Voting isn't open yet."}
        </p>
        <a className="cozy-btn primary" href={reviewing ? "/results" : "/"} onClick={reviewing ? onResults : onHome}>
          {reviewing ? "See the results" : "Back to the front page"}
        </a>
      </div>
    );
  }
  if (awards === "locked" || awards.length === 0) {
    return <div className="cozy-panel p-8">No awards to vote on yet.</div>;
  }
  // A preview shows what its stage would (a round's awards, or the main
  // vote's, rinlux); visitors get what's open now.
  const names = [...new Set(list.map((a) => a.round).filter((r): r is string => !!r))];
  const stageRound = previewStage ? votingStages[previewStage] : undefined;
  const previewRound = stageRound === undefined || stageRound === null ? null : (names[stageRound] ?? null);
  const stageAwards = !preview
    ? votable
    : stageRound === undefined
      ? list
      : stageRound === null
        ? list.filter((a) => !a.round)
        : list.filter((a) => a.round === previewRound);
  const bannerRound = preview ? previewRound : round;
  // Awards of the round that open on different days: voters get one at a time, so the preview does too.
  const daily = preview && previewRound !== null && new Set(stageAwards.map((a) => a.opensAt)).size > 1;
  const shown = daily ? stageAwards.slice(part, part + 1) : stageAwards;
  const today = shown.length === 1 && inARound(shown[0]!) ? shown[0]! : null;
  const windows: Window[] | undefined = daily
    ? stageAwards.map((a) => ({ title: a.title, opensAt: a.opensAt ?? 0, closesAt: a.closesAt ?? 0 }))
    : rounds.find((r) => r.name === bannerRound)?.windows;
  const upNext = today && nextPart(windows, today.opensAt!);
  // A preview without real dates has made-up ones: don't show those.
  const others = start && start > now && (!preview || config.clock !== undefined) ? `The other awards open ${siteDay(start / 1000)}.` : "The other awards open later.";
  return (
    <>
      {bannerRound && !ranking && (
        <div className="cozy-panel mb-4 flex flex-wrap items-center gap-3 px-5 py-3" style={{ background: "var(--highlight)" }}>
          <span className="cozy-chip coral">{windows && today ? today.title : bannerRound}</span>
          <span className="font-semibold">
            {windows && today
              ? `${today.title} is open for one day only, until ${when(today.closesAt! * 1000)}.${upNext ? ` ${upNext.title} opens ${siteDay(upNext.opensAt)}.` : ""}`
              : `This round has its own vote${roundEnd && !preview ? `, open until ${when(roundEnd)}` : ""}.`}{" "}
            {others}
          </span>
        </div>
      )}
      {daily && !ranking && (
        <div className="cozy-panel mb-4 flex flex-wrap items-center gap-2 px-5 py-3" role="group" aria-label="Day to preview">
          <span className="mr-1 font-semibold">Voters get one a day. Preview:</span>
          {stageAwards.map((a, i) => (
            <button key={a.id} type="button" className={`cozy-btn ${i === part ? "primary" : ""}`} aria-pressed={i === part} onClick={() => setPart(i)}>
              {a.title.replace(/^DGGer /, "")}
              {a.opensAt ? `, ${siteDay(a.opensAt, "short")}` : ""}
            </button>
          ))}
        </div>
      )}
      <Ballot
        key={daily ? shown[0]?.id : undefined}
        awards={shown}
        me={me}
        preview={preview}
        voted={voted}
        setVoted={setVoted}
        end={daily && today ? today.closesAt! * 1000 : end}
        rounds={rounds}
        onRanking={setRanking}
      />
    </>
  );
}

function Ballot({
  awards,
  me,
  preview,
  voted,
  setVoted,
  end,
  rounds,
  onRanking,
}: {
  awards: Award[];
  me: Me;
  preview: boolean;
  voted: Record<string, string[]>;
  setVoted: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  end: number | null;
  rounds: Round[];
  /** A top 10 is being made: the page around it makes way. */
  onRanking: (on: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [layer, fire] = useBursts();
  // Start at the first award not voted on yet.
  const [step, setStep] = useState(() => Math.max(0, awards.findIndex((a) => !voted[a.id])));
  // Picks not saved yet, kept in this browser until they are (rinlux: saved
  // when you move on), so a closed tab or signing in loses nothing.
  const picksKey = `${preview ? "preview" : "vote"}.picks`;
  const [picks, setPicksState] = useState<Record<string, string[]>>(() => {
    try {
      return JSON.parse(localStorage.getItem(picksKey) ?? "{}");
    } catch {
      return {};
    }
  });
  const setPicks = (next: Record<string, string[]>) => {
    setPicksState(next);
    try {
      localStorage.setItem(picksKey, JSON.stringify(next));
    } catch {}
  };
  // Saved already: nothing pending for it.
  const pending = awards.filter((a) => !voted[a.id] && !a.points && (picks[a.id]?.length ?? 0) > 0);
  const [casting, setCasting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watching, setWatching] = useState<Clip | null>(null);
  // DGGer's groups and final: a chatter's destiny.gg profile, as the wildcards show it (rinlux).
  const [profileOf, setProfileOf] = useState<Chatter | null>(null);
  const chatterOf = (a: Award, n: Nominee): Chatter => ({
    id: n.id,
    name: n.title,
    emote: n.emote,
    image: n.image,
    // Admins (and previews) read profiles from the admin route; voters from the award's.
    profile: canPreview(me) ? `/api/admin/dgg-profile/${encodeURIComponent(n.title)}` : `/api/nominees/${encodeURIComponent(a.id)}/${encodeURIComponent(n.id)}/profile`,
  });
  // The how-it-works steps (VoteTutorial.tsx) already passed in this browser,
  // and the ones a voter asked to see again.
  const [passed, setPassed] = useState<Kind[]>(passedTutorials);
  const [reopened, setReopened] = useState<Kind | null>(null);
  // Points ballots as cast (groups of equals), to show them back.
  const [places, setPlaces] = useState<Record<string, Places>>({});
  useEffect(() => {
    if (preview || !me || !awards.some((a) => a.points && voted[a.id])) return;
    fetch("/api/vote/places")
      .then((r) => (r.ok ? r.json() : {}))
      .then(setPlaces)
      .catch(() => {});
  }, [preview, me, awards, voted]);

  const done = step >= awards.length;
  const award = awards[step];
  const saved = award ? voted[award.id] : undefined;
  /** Changing a vote already saved: it stands until the new picks are saved. */
  const [changing, setChanging] = useState(false);
  // A top 10 as cast, shown locked. Picks and rankings stay clickable: with a
  // button to unlock them, voters didn't see how to change them (StrawWaffle, 2026-12-26).
  const mine = award?.points ? saved : undefined;
  const chosen = award ? ((changing ? picks[award.id] : (saved ?? picks[award.id])) ?? []) : [];
  const votedCount = awards.filter((a) => voted[a.id]).length;
  // Before the first ranked award and the first top 10, how it works: only for
  // voters new to it (rinlux, 2027-01-01). A vote of that kind counts as
  // knowing it, on any device and from DGGer's earlier rounds too.
  const kind: Kind | null = award && !saved ? (award.points ? "points" : award.ranked ? "ranked" : null) : null;
  const knows = (k: Kind) =>
    passed.includes(k) ||
    awards.some((a) => voted[a.id] && (k === "points" ? a.points : a.ranked)) ||
    (k === "points" ? [DGGER.wildcards] : DGGER.groups).some((id) => voted[id]);
  const explaining = kind !== null && (reopened === kind || !knows(kind)) ? kind : null;
  const pass = (k: Kind) => {
    const next = [...new Set([...passed, k])];
    setPassed(next);
    setReopened(null);
    try {
      localStorage.setItem(PASSED_KEY, JSON.stringify(next));
    } catch {}
  };

  // Making a top 10 takes the whole window (RankChatters.tsx), so what's around it goes: it was half a screen of notices.
  const ranking = !!award?.points && !mine && !explaining;
  useEffect(() => {
    onRanking(ranking);
    if (ranking) scrollTo({ top: 0 });
    return () => onRanking(false);
  }, [ranking]);
  const alone = ranking && awards.length === 1;

  // A single pick gets a box drawn round it by hand.
  useEffect(() => {
    if (!award || award.ranked || chosen.length !== 1 || !grid.current) return;
    const card = grid.current.querySelector<HTMLElement>(`[data-nominee="${CSS.escape(chosen[0]!)}"]`);
    if (!card) return;
    const a = annotate(card, { type: "box", color: cssVar("--primary-shadow"), strokeWidth: 3, padding: 4, animationDuration: 500 });
    a.show();
    return () => a.remove();
  }, [award, chosen.join()]);

  // Keep the current award in view in the ballot list, which scrolls on its own.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = list.current;
    const item = el?.querySelector<HTMLElement>("[aria-current=step]") ?? (done ? (el?.lastElementChild as HTMLElement | null) : null);
    if (!el || !item) return;
    const box = el.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (r.top < box.top || r.bottom > box.bottom) el.scrollTo({ top: el.scrollTop + (r.top - box.top) - box.height / 3, behavior: "smooth" });
  }, [step, done]);

  /** This award's picks are now `ids`. On a saved vote that starts a change; back to the same picks ends it. */
  const edit = (ids: string[]) => {
    if (!award) return;
    if (saved && ids.join() === saved.join()) return keep();
    setPicks({ ...picks, [award.id]: ids });
    setChanging(!!saved);
  };
  /** Stop changing it: the saved vote stays. */
  const keep = () => {
    if (!award) return;
    const { [award.id]: _, ...rest } = picks;
    setPicks(rest);
    setError(null);
    setChanging(false);
  };
  const moveTo = (i: number) => {
    setError(null);
    setChanging(false);
    setReopened(null);
    setStep(i);
    box.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  /**
   * Save one award's picks. In a preview nothing is sent, but it counts as
   * saved for this visit. Throws the reason it couldn't be saved.
   */
  const save = async (a: Award, ids: string[]) => {
    if (!preview) {
      await postVote(
        a.ranked ? { category_id: a.id, ranking: ids } : { category_id: a.id, nominee_id: ids[0] },
        !!me,
        "Couldn't save your vote. Your picks are kept, try again in a moment.",
      );
    }
    setVoted((v) => ({ ...v, [a.id]: ids }));
  };
  /** Leave for award `i` (or Finish): this award's picks are saved on the way, unless signed out. */
  const go = async (i: number, e?: React.MouseEvent) => {
    if (i === step) return;
    const leaving = award && !award.points && (changing || !saved) ? (picks[award.id] ?? []) : [];
    // Where the click was, read now: after the save the event's target is gone.
    const at = e ? originOf(e, box.current) : null;
    // A change that changes nothing, or takes everything out, leaves the saved vote as it is.
    if (changing && (leaving.length === 0 || leaving.join() === saved?.join())) {
      keep();
    } else if (leaving.length && (me || preview)) {
      setCasting(true);
      try {
        await save(award!, leaving);
        const { [award!.id]: _, ...rest } = picks;
        setPicks(rest);
        if (at) fire("CHEERSTINY", ...at, 6);
      } catch (err) {
        setError((err as Error).message);
        return;
      } finally {
        setCasting(false);
      }
    }
    moveTo(i);
  };
  /** Finish: save every pick not saved yet. */
  const saveAll = async () => {
    setCasting(true);
    setError(null);
    let rest = { ...picks };
    try {
      for (const a of pending) {
        await save(a, picks[a.id]!);
        const { [a.id]: _, ...left } = rest;
        rest = left;
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPicks(rest);
      setCasting(false);
    }
  };
  const choose = (e: React.MouseEvent, id: string) => {
    if (!award || mine || casting) return;
    setError(null);
    if (award.ranked && award.rankLimit && !chosen.includes(id) && chosen.length >= award.rankLimit) {
      setError(`You already have ${award.rankLimit} picks. Press one of them to take it out, then pick someone else.`);
      return;
    }
    edit(award.ranked ? (chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]) : [id]);
    if (!chosen.includes(id)) fire("Klappa", ...originOf(e, box.current), award.ranked ? 3 : 6);
  };
  /** Save a changed vote and stay here. */
  const saveChange = async (e: React.MouseEvent) => {
    if (!award || !changing || chosen.length === 0) return;
    // Read now: after the save the event's target is gone.
    const at = originOf(e, box.current);
    setCasting(true);
    setError(null);
    try {
      await save(award, chosen);
      keep();
      fire("CHEERSTINY", ...at, 6);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCasting(false);
    }
  };
  const cast = async (e: React.MouseEvent, top?: Places) => {
    if (!award || (top ? top.length === 0 : chosen.length === 0)) return;
    const [x, y] = originOf(e, box.current);
    setCasting(true);
    setError(null);
    try {
      if (!preview) {
        await postVote(
          top
            ? { category_id: award.id, places: top }
            : award.ranked
              ? { category_id: award.id, ranking: chosen }
              : { category_id: award.id, nominee_id: chosen[0] },
          !!me,
          "Couldn't cast your vote. Your answers are kept, try again in a moment.",
        );
      }
      setVoted((v) => ({ ...v, [award.id]: top ? top.flat() : chosen }));
      if (top) {
        setPlaces((p) => ({ ...p, [award.id]: top }));
        try {
          localStorage.removeItem(topTenKey(award.id, preview));
        } catch {}
      }
      fire("CHEERSTINY", x, y, 6);
      setTimeout(() => fire("Klappa", x + 60, y, 6), 200);
      setTimeout(() => moveTo(step + 1), 900);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCasting(false);
    }
  };

  return (
    <div className="space-y-4">
      {preview && !ranking && (
        <div className="cozy-panel flex flex-wrap items-center gap-3 px-5 py-3" style={{ background: "var(--highlight)" }}>
          <span className="cozy-chip coral">Preview</span>
          <span className="font-semibold">The voting page as voters will see it. Votes cast here aren't saved.</span>
        </div>
      )}
      {!preview && !me && !ranking && (
        <div className="cozy-panel flex flex-wrap items-center gap-3 px-5 py-3">
          <span className="font-semibold">Sign in with your destiny.gg account to vote. You can look around first.</span>
          <a className="cozy-btn primary ml-auto" href="/signin?next=/vote">
            Sign in
          </a>
        </div>
      )}

      <div className={alone ? "" : ranking ? "grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]" : "grid gap-5 md:grid-cols-[260px_minmax(0,1fr)]"}>
        <Dialog.Root open={!!profileOf} onOpenChange={(o) => !o && setProfileOf(null)}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
            <Dialog.Content
              className="cozy-panel lab-pop fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[min(640px,94vw)] -translate-x-1/2 -translate-y-1/2 space-y-3 overflow-y-auto p-5"
              aria-describedby={undefined}
            >
              <div className="flex items-center justify-between">
                <Dialog.Title className="text-xl font-black">{profileOf?.name}'s profile</Dialog.Title>
                <Dialog.Close className="cozy-btn">Close</Dialog.Close>
              </div>
              {profileOf && <MatchCard chatter={profileOf} />}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Dialog.Root open={!!watching} onOpenChange={(o) => !o && setWatching(null)}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
            <Dialog.Content
              className="cozy-panel lab-pop fixed top-1/2 left-1/2 z-50 w-[min(880px,94vw)] -translate-x-1/2 -translate-y-1/2 space-y-3 p-5"
              aria-describedby={undefined}
            >
              <div className="flex items-center justify-between">
                <Dialog.Title className="text-xl font-black">{watching?.title}</Dialog.Title>
                <Dialog.Close className="cozy-btn">Close</Dialog.Close>
              </div>
              {watching && <ClipPlayer clip={watching} />}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        {/* The ballot: every award, what's done, and where you are. */}
        <aside className={`cozy-panel h-fit p-3 ${alone ? "hidden" : ranking ? "max-xl:hidden" : awards.length === 1 && !mine && !done ? "max-md:hidden" : ""} md:sticky md:top-[calc(var(--lab-header,64px)+1rem)]`}>
          <div className="flex items-center justify-between px-2 pb-2">
            <span className="font-black">Your ballot</span>
            <span className="cozy-chip">
              {votedCount}/{awards.length}
            </span>
          </div>
          <ol ref={list} className="max-h-[60vh] space-y-1 overflow-y-auto">
            {awards.map((a, i) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  className="cozy-row flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-sm font-bold"
                  style={step === i ? { background: "var(--highlight)" } : undefined}
                  aria-current={step === i ? "step" : undefined}
                >
                  <span>{a.title}</span>
                  {voted[a.id] && <Emote name="Klappa" size={0.5} title="Voted" />}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => go(awards.length)}
                className="cozy-row w-full rounded-2xl px-3 py-2 text-left text-sm font-bold"
                style={done ? { background: "var(--highlight)" } : undefined}
              >
                Finish
              </button>
            </li>
          </ol>
          {end && (
            <p className="px-2 pt-2 text-xs font-semibold" style={{ color: "var(--muted)" }}>
              Voting closes {when(end)}.
            </p>
          )}
        </aside>

        <section ref={box} className={`relative scroll-mt-[calc(var(--lab-header,64px)+1rem)] ${ranking ? "min-w-0" : "cozy-panel min-h-[28rem] overflow-hidden p-4 sm:p-6"}`}>
          {layer}
          {explaining === "ranked" && <RankedTutorial group={!!award && DGGER.groups.includes(award.id)} onDone={() => pass("ranked")} />}
          {explaining === "points" && <PointsTutorial onDone={() => pass("points")} />}
          {award && !explaining && (
            <div className="space-y-5">
              <div className={ranking ? "hidden" : "flex flex-wrap gap-2"}>
                <span className="cozy-chip coral">
                  Award {step + 1} of {awards.length}
                </span>
                {/* How this award is voted, bright, since it changes from award to award (rinlux). */}
                <span className="cozy-chip green">
                  {award.points
                    ? "Top 10: points for your favourites"
                    : award.ranked
                      ? award.rankLimit
                        ? `Rank your top ${award.rankLimit}`
                        : "Rank as many as you like"
                      : "Pick one"}
                </span>
                {saved && <span className="cozy-chip">{changing ? "Changing your vote" : "Voted"}</span>}
              </div>
              <div className={ranking ? "hidden" : ""}>
                <h2 className="text-3xl font-black">{award.title}</h2>
                {award.description && (
                  <p className="mt-1 font-semibold" style={{ color: "var(--muted)" }}>
                    {award.description}
                  </p>
                )}
                {saved && !award.points && (
                  <p className="mt-1 font-extrabold">
                    {changing
                      ? "You're changing your vote."
                      : award.ranked
                        ? "Your vote is saved. To change it, press one of your picks to take it out, then pick someone else."
                        : "Your vote is saved. To change it, pick someone else."}
                  </p>
                )}
                {award.ranked && !saved && (
                  <p className="mt-1 text-sm font-semibold" style={{ color: "var(--muted)" }}>
                    {award.nominees.some((n) => n.clip)
                      ? "Click a clip to watch it. Rank your favourite first, then your second choice, and so on. Press again to take one out."
                      : "Click your favourite first, then your second choice, and so on. Click again to take one out."}{" "}
                    <button type="button" className="underline" onClick={() => setReopened("ranked")}>
                      How does this work?
                    </button>
                  </p>
                )}
              </div>

              {award.points && (
                <PointsBallot
                  award={award}
                  admin={canPreview(me)}
                  preview={preview}
                  mine={mine ? (places[award.id] ?? mine.map((id) => [id])) : null}
                  onHelp={() => setReopened("points")}
                  canCast={!!me || preview}
                  casting={casting}
                  onCast={cast}
                />
              )}

              {/* The DGGer final, before the groups advance (seen only in a preview: an empty award is never open). */}
              {award.nominees.length === 0 && (
                <p className="cozy-panel p-5 font-semibold" style={{ color: "var(--muted)" }}>
                  No nominees yet. The finalists arrive here when the round before is advanced.
                </p>
              )}

              {!award.points && (
              <div ref={grid} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {award.nominees.map((n) => {
                  const rank = chosen.indexOf(n.id);
                  const on = rank >= 0;
                  return (
                    <NomineeCard
                      key={n.id}
                      nominee={n}
                      rank={award.ranked && on ? rank + 1 : null}
                      on={on}
                      mine={!!mine}
                      single={!award.ranked}
                      buttons={award.nominees.some((x) => x.clip)}
                      onChoose={(e) => choose(e, n.id)}
                      onWatch={() => n.clip && setWatching(n.clip)}
                      profile={isChatterAward(award.id) ? chatterOf(award, n).profile : null}
                      onProfile={isChatterAward(award.id) ? () => setProfileOf(chatterOf(award, n)) : undefined}
                    />
                  );
                })}
              </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {award.ranked && chosen.length > 0 && (
                  <button type="button" className="cozy-btn" onClick={() => edit([])}>
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  className={`cozy-btn ${saved || chosen.length > 0 ? "primary" : ""}`}
                  disabled={casting}
                  onClick={(e) => {
                    if (!saved && chosen.length === 0) fire("Skip", ...originOf(e, box.current), 3);
                    void go(step + 1, e);
                  }}
                >
                  {casting ? "Saving…" : saved || chosen.length > 0 ? (step + 1 < awards.length ? "Next award →" : "Finish →") : "Skip for now"}
                </button>
                {!mine && !award.points && !me && !preview && (
                  <a className="cozy-btn primary" href="/signin?next=/vote">
                    Sign in to vote
                  </a>
                )}
                {!saved && !award.points && (
                  <span className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
                    {me || preview
                      ? "Your picks are saved when you move on. You can change them until voting closes."
                      : "Your picks are kept in this browser until you sign in."}
                  </span>
                )}
              </div>
              {/* Over the page, not under the cards: with a dozen of them that's out of sight. */}
              {(error || changing) && (
                <div
                  className="cozy-panel fixed bottom-4 left-1/2 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-3 px-5 py-3 font-semibold"
                  role="region"
                  aria-label="Your vote"
                >
                  <span role={error ? "alert" : "status"} style={error ? { color: "var(--coral-ink)" } : undefined}>
                    {error ?? (chosen.length > 0 ? "Your new vote isn't saved yet." : "Pick someone, or your old vote stays.")}
                  </span>
                  {changing && (
                    <>
                      {chosen.length > 0 && (
                        <button type="button" className="cozy-btn primary" disabled={casting} onClick={saveChange}>
                          {casting ? "Saving…" : "Save my new vote"}
                        </button>
                      )}
                      <button type="button" className="cozy-btn" disabled={casting} onClick={keep}>
                        Undo
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {done && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-4">
                <Emote name={votedCount === awards.length ? "CHEERSTINY" : "PepoG"} size={1.4} />
                <div>
                  <h2 className="text-3xl font-black">
                    {votedCount === awards.length ? "Thanks for voting!" : `You've voted in ${votedCount} of ${awards.length}`}
                  </h2>
                  <p className="font-semibold" style={{ color: "var(--muted)" }}>
                    {votedCount === awards.length
                      ? thanksFor(awards, rounds)
                      : "Here's your ballot. You can still vote in anything you skipped until voting closes."}
                  </p>
                </div>
              </div>
              {/* Your ballot: what's saved, what's picked but not saved yet, and what's skipped. */}
              <ol className="space-y-1.5">
                {awards.map((a, i) => {
                  const saved = voted[a.id];
                  const picked = !saved ? picks[a.id] : undefined;
                  const action = saved && a.points ? "See it" : saved || picked?.length ? "Change" : "Vote";
                  const names = (ids: string[]) =>
                    ids.map((id, n) => `${a.ranked ? `${n + 1}. ` : ""}${a.nominees.find((x) => x.id === id)?.title ?? id}`).join(a.ranked ? ", " : " · ");
                  return (
                    <li
                      key={a.id}
                      className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-2xl px-3 py-2"
                      style={{ background: saved ? "var(--cream)" : picked?.length ? "var(--highlight)" : undefined }}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-extrabold">{a.title}</span>
                          {(saved || !!picked?.length) && <span className={`cozy-chip ${saved ? "green" : "coral"}`}>{saved ? "Saved" : "Not saved yet"}</span>}
                        </div>
                        <span className="block text-sm font-semibold wrap-anywhere" style={{ color: "var(--muted)" }}>
                          {saved ? names(saved) : picked?.length ? names(picked) : a.points ? "Your top 10 isn't cast yet" : "Skipped"}
                        </span>
                      </div>
                      {/* A button that looks like one: a tag saying "Saved · change" didn't (StrawWaffle, 2026-12-26). */}
                      <button type="button" className="cozy-btn pick min-w-24 justify-center" onClick={() => void go(i)} aria-label={`${action}: ${a.title}`}>
                        {action}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {pending.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  {me || preview ? (
                    <button type="button" className="cozy-btn primary" disabled={casting} onClick={() => void saveAll()}>
                      {casting ? "Saving…" : `Submit all (${pending.length})`}
                    </button>
                  ) : (
                    <a className="cozy-btn primary" href="/signin?next=/vote">
                      Sign in to submit your picks
                    </a>
                  )}
                  <span className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
                    You can still change them until voting closes.
                  </span>
                </div>
              )}
              {error && <p className="font-semibold" style={{ color: "var(--coral-ink)" }}>{error}</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** Where a points award's top 10 in progress is kept in this browser. */
const topTenKey = (awardId: string, preview: boolean) => `${preview ? "preview" : "vote"}.top10.${awardId}`;

/**
 * A points award's ballot: the top 10 maker (swipe, then compare), then the
 * finished list with Cast. Once cast, the list as cast.
 */
/**
 * One nominee on a pick or ranked award. Clicking it picks it, except when it
 * has a clip: then clicking plays the clip and a button underneath picks it.
 * When one of an award's nominees has a clip, all of them get the button
 * (`buttons`), so they're picked the same way (rinlux).
 */
function NomineeCard({
  nominee: n,
  rank,
  on,
  mine,
  single,
  buttons,
  onChoose,
  onWatch,
  profile = null,
  onProfile,
}: {
  nominee: Nominee;
  rank: number | null;
  on: boolean;
  mine: boolean;
  single: boolean;
  buttons: boolean;
  onChoose: (e: React.MouseEvent) => void;
  onWatch: () => void;
  /** A chatter award: where their destiny.gg profile loads from, for the bio. */
  profile?: string | null;
  /** A chatter award: open their destiny.gg profile. */
  onProfile?: () => void;
}) {
  const clip = !!n.clip;
  // A chatter without a description of their own gets their destiny.gg bio (StrawWaffle, 2026-12-25).
  const bio = bioOf(useProfile(n.description ? null : profile)?.bio);
  const about = n.description || bio;
  const frame = {
    background: "var(--cream)",
    borderColor: on ? "var(--primary-shadow)" : "var(--panel-border)",
    boxShadow: `0 5px 0 ${on ? "var(--primary-shadow)" : "var(--cream-shadow)"}`,
    opacity: mine && !on ? 0.55 : 1,
  };
  const body = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[14px]" style={{ background: "var(--panel-border)" }}>
        {n.image ? (
          <RetryImg src={n.image} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          n.emote && (
            <span className="flex h-full w-full items-center justify-center" style={{ background: "var(--cream)" }}>
              <Emote name={n.emote} size={2.4} />
            </span>
          )
        )}
        {clip && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-full pl-1 text-xl transition-transform group-hover:scale-110"
              style={{ background: "var(--coral)", color: "var(--primary-text)" }}
              aria-hidden
            >
              ▶
            </span>
          </span>
        )}
        {rank !== null && (
          <span
            className="hand absolute top-2 left-2 flex h-9 w-9 items-center justify-center rounded-full text-2xl font-bold"
            style={{ background: "var(--primary)", color: "var(--primary-text)" }}
          >
            {rank}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 px-1 pt-2">
        <span className="font-extrabold leading-tight">{n.title}</span>
        {on && single && (!buttons || mine) && <span className="cozy-chip green shrink-0">{mine ? "Your vote" : "Your pick"}</span>}
      </div>
      {about && (
        // A description is shown whole; a bio is cut, as their profile has all of it.
        <p className={`px-1 pt-1 text-xs font-semibold wrap-anywhere ${n.description ? "" : "line-clamp-4"}`} style={{ color: "var(--muted)" }}>
          <Linked text={about} />
        </p>
      )}
    </>
  );

  // The card's button lies over its content, not around it: a button can't hold
  // the links in a bio, or the Profile button. Those stand above it (z-10).
  const cover = "absolute inset-0 cursor-pointer rounded-[18px] disabled:cursor-default";
  if (!buttons) {
    return (
      <div
        data-nominee={n.id}
        data-on={on || undefined}
        className={`${mine ? "" : "cozy-card active:translate-y-[3px]"} group relative flex h-full flex-col rounded-[20px] border-2 p-2`}
        style={frame}
      >
        {body}
        <button type="button" className={cover} onClick={onChoose} disabled={mine} aria-label={rank === null ? n.title : `${n.title}, ranked #${rank}`} aria-pressed={on} />
        {onProfile && (
          <button type="button" className="cozy-chip absolute top-3.5 right-3.5 z-10 cursor-pointer" onClick={onProfile}>
            Profile
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-nominee={n.id} className="flex h-full flex-col rounded-[20px] border-2 p-2" style={frame}>
      <div className="group relative flex flex-1 flex-col">
        {body}
        <button type="button" className={cover} onClick={clip ? onWatch : onChoose} disabled={!clip && mine} aria-label={clip ? `Watch the clip of ${n.title}` : n.title} />
      </div>
      {!mine && (
        <button
          type="button"
          className={`cozy-btn mt-2 justify-center ${on ? "primary" : "pick"}`}
          onClick={onChoose}
          aria-pressed={on}
        >
          {on ? (single ? "Picked" : `Ranked #${rank} · take out`) : single ? "Pick this" : "Rank this"}
        </button>
      )}
    </div>
  );
}

function PointsBallot({
  award,
  admin,
  preview,
  mine,
  onHelp,
  canCast,
  casting,
  onCast,
}: {
  award: Award;
  admin: boolean;
  preview: boolean;
  mine: Places | null;
  onHelp: () => void;
  canCast: boolean;
  casting: boolean;
  onCast: (e: React.MouseEvent, top: Places) => void;
}) {
  const chatters: Chatter[] = award.nominees
    .map((n) => {
      const name = n.title.replace(/^\d+\.\s*/, "").trim();
      return {
        id: n.id,
        name,
        emote: n.emote,
        image: n.image,
        // Admins (and previews) read profiles from the admin route; voters from the award's.
        profile: !name ? null : admin ? `/api/admin/dgg-profile/${encodeURIComponent(name)}` : `/api/nominees/${encodeURIComponent(award.id)}/${encodeURIComponent(n.id)}/profile`,
      };
    })
    .filter((c) => c.name);
  const byId = new Map(chatters.map((c) => [c.id, c]));
  if (mine) {
    return (
      <div className="space-y-2">
        <Final result={mine.filter((g) => g.every((id) => byId.has(id)))} byId={byId} top={10} title="Your top 10, as cast" />
      </div>
    );
  }
  return (
    <TopTen
      chatters={chatters}
      storageKey={topTenKey(award.id, preview)}
      title="Your top 10"
      tools={
        <>
          {preview && <span className="cozy-chip coral max-lg:hidden">Preview: nothing is saved</span>}
          {!canCast && (
            <a className="font-bold underline max-lg:hidden" href="/signin?next=/vote">
              Sign in to vote
            </a>
          )}
          <button type="button" className="font-semibold underline max-lg:hidden" style={{ color: "var(--muted)" }} onClick={onHelp}>
            How does this work?
          </button>
        </>
      }
      done={(top) => (
        <div className="cozy-panel flex flex-wrap items-center gap-3 px-5 py-4">
          {canCast ? (
            <button type="button" className="cozy-btn primary" disabled={casting || top.length === 0} onClick={(e) => onCast(e, top)}>
              {casting ? "Casting…" : "Cast my top 10"}
            </button>
          ) : (
            <a className="cozy-btn primary" href="/signin?next=/vote">
              Sign in to vote
            </a>
          )}
          <span className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
            A top 10 is final once cast. Not happy with it? Step back, or start over, before you cast.
          </span>
        </div>
      )}
    />
  );
}

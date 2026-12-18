import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, ErrorText, Field, inputClass } from "@/admin/components/editor/fields";
import { SITE_TIME_ZONE_LABEL, formatInZone, fromZoneInput, toZoneInput } from "@/lib/zoned";
import { type AdvancePlan, advanceDgger, fetchAdminNom, fetchAdvancePlan, fetchConfig, saveAwardDates, saveRoundDates } from "@/lib/queries";

// Rounds (src/lib/rounds.ts): awards that vote on their own dates, on a page
// of their own, before the main vote. DGGer has two (rinlux, 2026-11-20):
// the wildcards and the group stage, whose groups can each have their own
// day (rinlux, 2026-12-18: wildcards on the 23rd, Groups A–E on the 26th–30th);
// the final, DGG Chatter of the Year, is with the main vote. This tab sets the
// dates, in Miami time, and can advance DGGer by hand; otherwise the site does
// it when a round closes (src/server/auto-advance.ts).

// Dates are entered and shown in Miami time, whatever the browser's zone
// (StrawWaffle, 2026-12-18: a voting day is midnight to midnight there).
const toLocalInput = (seconds?: number | null) => toZoneInput(seconds);
const fromLocalInput = (value: string) => fromZoneInput(value);
/** A closing time at :59 takes the whole minute, so 23:59 closes at 23:59:59. */
const closingFrom = (value: string) => {
  const s = fromZoneInput(value);
  return s !== undefined && value.endsWith(":59") ? s + 59 : s;
};
/** "YYYY-MM-DD" plus some days. */
const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
};
const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const zoneHint = `${SITE_TIME_ZONE_LABEL}, US Eastern (yours: ${browserZone})`;
const shown = (seconds?: number | string | null) => `${formatInZone(seconds)} ${SITE_TIME_ZONE_LABEL}`;

export function RoundsTab() {
  const awards = useQuery({ queryKey: ["admin-nominees"], queryFn: fetchAdminNom });
  const config = useQuery({ queryKey: ["config"], queryFn: fetchConfig });
  if (awards.isPending || config.isPending) return <p className="text-sm">Loading…</p>;
  if (awards.isError) return <ErrorText>Couldn't load the awards: {awards.error.message}</ErrorText>;
  const rounds = new Map<string, typeof awards.data>();
  for (const a of awards.data) if (a.round) rounds.set(a.round, [...(rounds.get(a.round) ?? []), a]);

  return (
    <div className="max-w-4xl space-y-6">
      <p className="text-sm text-neutral-600">
        A round votes on its own dates, on a page of its own: while one is open, nothing else can be voted on. Give an
        award a round in its settings (Nominees). Everything else follows the main voting dates in Settings: now{" "}
        {shown(config.data?.startTime)} to {shown(config.data?.endTime)}.
      </p>
      {rounds.size === 0 && <p className="text-sm">No awards are in a round.</p>}
      {[...rounds.entries()].map(([name, list]) => (
        <RoundDates key={`${name}:${list.map((a) => `${a.opensAt}-${a.closesAt}`).join()}`} name={name} awards={list} />
      ))}
      <section className="space-y-3 rounded border border-neutral-200 bg-white p-4">
        <h2 className="text-base font-bold">Advance DGGer</h2>
        <p className="text-sm text-neutral-600">
          The site does this by itself within a minute of a round closing (in voting mode, once every award counted has
          ballots), letting everyone tied at the cut through: a tie in the wildcards can put two in one group. To decide
          ties yourself, count and confirm here before then. Each advance is one entry in the History; undo takes the
          nominees it added back out, as long as nobody has voted for them, and the site won't redo it by itself.
        </p>
        <Advance step="groups" title="Wildcards → groups" text="The top 5 by points, drawn at random into Groups A–E, one each." />
        <Advance step="final" title="Groups → final" text="The top 2 of each group by instant runoff, into DGG Chatter of the Year." />
      </section>
    </div>
  );
}

function RoundDates({ name, awards }: { name: string; awards: { id: string; title: string; opensAt: number | null; closesAt: number | null }[] }) {
  const queryClient = useQueryClient();
  const first = awards[0]!;
  const [opens, setOpens] = useState(toLocalInput(first.opensAt));
  const [closes, setCloses] = useState(toLocalInput(first.closesAt));
  const mixed = awards.some((a) => a.opensAt !== first.opensAt || a.closesAt !== first.closesAt);
  const save = useMutation({
    mutationFn: () => saveRoundDates({ name, opensAt: fromLocalInput(opens)!, closesAt: closingFrom(closes)! }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-nominees"] });
      queryClient.invalidateQueries({ queryKey: ["config"] });
    },
  });
  const bad = !opens || !closes || opens >= closes;
  return (
    <section className="space-y-3 rounded border border-neutral-200 bg-white p-4">
      <h2 className="text-base font-bold">{name}</h2>
      <p className="text-sm text-neutral-600">{awards.map((a) => a.title).join(", ")}</p>
      {mixed && <p className="text-sm text-amber-700">Its awards have their own dates (below). Saving here gives them all these instead.</p>}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Voting opens" hint={zoneHint}>
          <input className={inputClass} type="datetime-local" value={opens} onChange={(e) => setOpens(e.currentTarget.value)} />
        </Field>
        <Field label="Voting closes">
          <input className={inputClass} type="datetime-local" value={closes} onChange={(e) => setCloses(e.currentTarget.value)} />
        </Field>
        <Button type="submit" variant="primary" disabled={bad || save.isPending}>
          Save dates
        </Button>
      </form>
      {opens && closes && opens >= closes && <ErrorText>It has to close after it opens.</ErrorText>}
      <ErrorText>{save.error?.message}</ErrorText>
      {save.isSuccess && <p className="text-sm text-green-700">Saved.</p>}
      {awards.length > 1 && <AwardDates key={awards.map((a) => `${a.id}:${a.opensAt}:${a.closesAt}`).join()} awards={awards} />}
    </section>
  );
}

/**
 * Each award in a round on its own dates (rinlux, 2026-12-18: DGGer's
 * groups one a day). The round's open while any of them is, and the front
 * page names the one that's open.
 */
function AwardDates({ awards }: { awards: { id: string; title: string; opensAt: number | null; closesAt: number | null }[] }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState(() => awards.map((a) => ({ id: a.id, title: a.title, opens: toLocalInput(a.opensAt), closes: toLocalInput(a.closesAt) })));
  const set = (i: number, key: "opens" | "closes", value: string) => setRows((old) => old.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  const changed = rows.filter((r, i) => r.opens !== toLocalInput(awards[i]!.opensAt) || r.closes !== toLocalInput(awards[i]!.closesAt));
  const bad = rows.some((r) => !r.opens || !r.closes || r.opens >= r.closes);
  const save = useMutation({
    mutationFn: async () => {
      for (const r of changed) await saveAwardDates({ id: r.id, opensAt: fromLocalInput(r.opens)!, closesAt: closingFrom(r.closes)! });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-nominees"] });
      queryClient.invalidateQueries({ queryKey: ["config"] });
    },
  });
  // One a day from the first award's opening day, midnight to midnight.
  const oneADay = () => {
    const first = rows[0]!.opens.slice(0, 10);
    if (!first) return;
    setRows((old) => old.map((r, i) => ({ ...r, opens: `${addDays(first, i)}T00:00`, closes: `${addDays(first, i)}T23:59` })));
  };

  return (
    <div className="space-y-2 border-t border-neutral-200 pt-3">
      <h3 className="text-sm font-bold">Each award on its own dates</h3>
      <p className="text-sm text-neutral-600">
        For one a day: set the first award's opening day, then "One a day from the first". A closing time of 23:59 runs to
        the end of that minute. {zoneHint}.
      </p>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="w-44 shrink-0 font-medium">{r.title}</span>
            <input
              className={`${inputClass} w-auto! min-w-52`}
              type="datetime-local"
              aria-label={`${r.title} opens`}
              value={r.opens}
              onChange={(e) => set(i, "opens", e.currentTarget.value)}
            />
            <span className="text-neutral-500">to</span>
            <input
              className={`${inputClass} w-auto! min-w-52`}
              type="datetime-local"
              aria-label={`${r.title} closes`}
              value={r.closes}
              onChange={(e) => set(i, "closes", e.currentTarget.value)}
            />
            {r.opens && r.closes && r.opens >= r.closes && <span className="text-red-700">closes before it opens</span>}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={!rows[0]?.opens} onClick={oneADay}>
          One a day from the first
        </Button>
        <Button variant="primary" disabled={bad || changed.length === 0 || save.isPending} onClick={() => save.mutate()}>
          Save each award's dates
        </Button>
        <ErrorText>{save.error?.message}</ErrorText>
        {save.isSuccess && <span className="text-sm text-green-700">Saved.</span>}
      </div>
    </div>
  );
}

/** Shuffled copy (the wildcards' draw into the groups). */
const shuffled = <T,>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

function Advance({ step, title, text }: { step: "groups" | "final"; title: string; text: string }) {
  const queryClient = useQueryClient();
  const [plan, setPlan] = useState<AdvancePlan | null>(null);
  // Who settles a tie at the cut, per award.
  const [settled, setSettled] = useState<Record<string, string[]>>({});
  const [draw, setDraw] = useState<string[]>([]);
  const count = useMutation({
    mutationFn: () => fetchAdvancePlan(step),
    onSuccess: (p) => {
      setPlan(p);
      setSettled({});
      if (step === "groups") setDraw(shuffled(p.targets.map((t) => t.id)));
    },
  });
  const confirm = useMutation({
    mutationFn: (picks: { from: string; id: string; to: string }[]) => advanceDgger({ step, picks }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-nominees"] });
      queryClient.invalidateQueries({ queryKey: ["history"] });
      count.mutate();
    },
  });

  const going = (s: AdvancePlan["standings"][number]) => [...s.through, ...(settled[s.award.id] ?? [])];
  const ready = plan && !plan.done && plan.standings.every((s) => going(s).length === s.places);
  const picks = () => {
    if (!plan) return [];
    if (step === "groups") {
      const s = plan.standings[0]!;
      return going(s).map((id, i) => ({ from: s.award.id, id, to: draw[i]! }));
    }
    return plan.standings.flatMap((s) => going(s).map((id) => ({ from: s.award.id, id, to: plan.targets[0]!.id })));
  };
  const titleOf = (id: string) => plan?.standings.flatMap((s) => s.rows).find((r) => r.id === id)?.title ?? id;
  const targetTitle = (id: string) => plan?.targets.find((t) => t.id === id)?.title ?? id;

  return (
    <div className="space-y-3 rounded border border-neutral-200 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-bold">{title}</h3>
        <span className="text-sm text-neutral-600">{text}</span>
        <span className="grow" />
        <Button disabled={count.isPending} onClick={() => count.mutate()}>
          {plan ? "Count again" : "Count and show who goes through"}
        </Button>
      </div>
      <ErrorText>{count.error?.message}</ErrorText>

      {plan && (
        <div className="space-y-3">
          {plan.done && (
            <p className="text-sm text-amber-700">
              Already done: {plan.targets.map((t) => `${t.title} has ${t.has.join(", ") || "nobody"}`).join("; ")}. Undo it in the
              History to do it again.
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {plan.standings.map((s) => (
              <div key={s.award.id} className="rounded border border-neutral-200 p-2 text-sm">
                <p className="font-bold">
                  {s.award.title} <span className="font-normal text-neutral-500">· {s.ballots} ballots · {s.places} through</span>
                </p>
                <ol className="mt-1 space-y-0.5">
                  {s.rows.map((r, i) => {
                    const through = s.through.includes(r.id);
                    const tied = s.tied.includes(r.id);
                    const picked = settled[s.award.id]?.includes(r.id);
                    return (
                      <li key={r.id} className="flex items-center gap-2">
                        <span className="w-5 text-right text-neutral-500">{i + 1}.</span>
                        <span className={through || picked ? "font-bold" : ""}>{r.title}</span>
                        <span className="text-neutral-500">{r.score}</span>
                        {through && <span className="text-green-700">through</span>}
                        {tied && (
                          <label className="flex items-center gap-1 text-amber-700">
                            <input
                              type="checkbox"
                              checked={!!picked}
                              disabled={plan.done}
                              onChange={(e) => {
                                const on = e.currentTarget.checked;
                                setSettled((old) => ({
                                  ...old,
                                  [s.award.id]: on ? [...(old[s.award.id] ?? []), r.id] : (old[s.award.id] ?? []).filter((x) => x !== r.id),
                                }));
                              }}
                            />
                            tied: pick
                          </label>
                        )}
                      </li>
                    );
                  })}
                </ol>
                {s.tied.length > 0 && (
                  <p className="mt-1 text-amber-700">
                    Tied at the cut: pick {s.places - s.through.length} of {s.tied.length}.
                  </p>
                )}
                {s.ballots === 0 && <p className="mt-1 text-neutral-500">No ballots yet.</p>}
              </div>
            ))}
          </div>

          {!plan.done && step === "groups" && (
            <div className="space-y-1 text-sm">
              <p className="font-bold">The draw</p>
              <ul>
                {plan.standings[0] &&
                  going(plan.standings[0]).map((id, i) => (
                    <li key={id}>
                      {titleOf(id)} → {targetTitle(draw[i] ?? "")}
                    </li>
                  ))}
              </ul>
              <Button onClick={() => setDraw(shuffled(plan.targets.map((t) => t.id)))}>Draw again</Button>
            </div>
          )}
          {!plan.done && step === "final" && ready && (
            <p className="text-sm">
              Into {plan.targets[0]!.title}: {picks().map((p) => titleOf(p.id)).join(", ")}.
            </p>
          )}
          {!plan.done && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                disabled={!ready || confirm.isPending}
                onClick={() => {
                  if (window.confirm(step === "groups" ? "Put these wildcards into the groups?" : "Put these chatters into the final?")) confirm.mutate(picks());
                }}
              >
                Confirm and advance
              </Button>
              {!ready && <span className="text-sm text-neutral-600">Settle the ties first (or wait for ballots).</span>}
              <ErrorText>{confirm.error?.message}</ErrorText>
            </div>
          )}
          {confirm.isSuccess && <p className="text-sm text-green-700">Done.</p>}
        </div>
      )}
    </div>
  );
}

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Section } from "@/admin/components/Section";
import { Button, ErrorText, inputClass } from "@/admin/components/editor/fields";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { DGGER } from "@/lib/dgger";
import { type VoteFilter, fetchBallots, fetchConfig, fetchVoteStats, getVoteResults } from "@/lib/queries";

const number = new Intl.NumberFormat();
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "short" });

export function VotesTab() {
  const [filter, setFilter] = useState<VoteFilter>({});
  // IP addresses show when they're being kept (Settings → Privacy), or when
  // some were kept earlier.
  const config = useQuery({ queryKey: ["config"], queryFn: fetchConfig });
  const ipOn = config.data?.recordIp === "on";
  // The award whose standings show; until one is picked, the one with the newest ballot.
  const [picked, setPicked] = useState<string | null>(null);
  const newest = useQuery({ queryKey: ["votes", 0, {}], queryFn: () => fetchBallots(0) });
  const award = picked ?? newest.data?.ballots[0]?.categoryId ?? null;
  const standings = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const show = (el: HTMLDivElement | null) => el?.scrollIntoView({ block: "start", behavior: "smooth" });
  return (
    <div className="space-y-6">
      <p className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-neutral-600">Download as a spreadsheet (CSV):</span>
        <a className="underline" href="/api/admin/export/results.csv">
          Results
        </a>
        <a className="underline" href="/api/admin/export/ballots.csv" title="Every ballot's choices in order, voters as numbers: no names or times">
          Ballots
        </a>
      </p>
      <Totals />
      <div ref={standings} className="scroll-mt-20">
        <Standings
          award={award}
          setAward={setPicked}
          onNominee={(awardId, nomineeId) => {
            setFilter({ awardId, nomineeId });
            show(list.current);
          }}
        />
      </div>
      <div ref={list} className="scroll-mt-20">
        <BallotList filter={filter} setFilter={setFilter} ipOn={ipOn} />
      </div>
      <Stats
        onAward={(id) => {
          setPicked(id);
          show(standings.current);
        }}
        onFilterIp={(ip) => {
          setFilter({ ip });
          show(list.current);
        }}
        ipOn={ipOn}
      />
    </div>
  );
}

type Results = Awaited<ReturnType<typeof getVoteResults>>;

/**
 * Who's ahead in one award, counted the way the results will be: the most
 * points, the runoff's winner, or the most votes. Ties name everyone tied.
 */
function leading(award: Results[number] | undefined): string {
  if (!award || award.totalVotes === 0) return "—";
  const ahead = award.options.filter((o) => o.isWinner);
  if (ahead.length === 0) return "—";
  const names = ahead.map((o) => o.title).join(" and ");
  const top = ahead[0]!;
  if (award.votingStyle === "points" && "points" in top) return `${names} · ${number.format(top.points ?? 0)} points`;
  const rounds = "runoff" in award && award.runoff ? award.runoff.rounds.length : 0;
  if (rounds > 1) return `${names} · after ${rounds} rounds`;
  return `${names} · ${number.format(top.count)} (${top.percentage}%)`;
}

const useStats = () => useQuery({ queryKey: ["vote-stats"], queryFn: fetchVoteStats, refetchInterval: 30000 });
// The same count as the results reveal (admins can see it in any mode).
const useResults = () => useQuery({ queryKey: ["vote-results"], queryFn: () => getVoteResults(true), refetchInterval: 60000 });

function Totals() {
  const stats = useStats();
  if (!stats.data) return null;
  const s = stats.data;
  return (
    <p className="text-sm">
      <b>{number.format(s.voters)}</b> voters cast <b>{number.format(s.ballots)}</b> ballots.{" "}
      <span className="text-neutral-600">{number.format(s.users)} people have signed in.</span>
    </p>
  );
}

const TOP = 10;

/** Everyone in one award, best first, as the results would count them now. */
function Standings({
  award,
  setAward,
  onNominee,
}: {
  award: string | null;
  setAward: (id: string) => void;
  /** Show the ballots naming this nominee. */
  onNominee: (awardId: string, nomineeId: string) => void;
}) {
  const [all, setAll] = useState(false);
  const results = useResults();
  if (results.isPending) return <p className="text-sm">Loading…</p>;
  if (results.isError) return <ErrorText>Couldn't count the votes: {results.error.message}</ErrorText>;
  const voted = results.data.filter((r) => r.totalVotes > 0);
  const r = voted.find((x) => x.categoryId === award) ?? voted[0];
  if (!r) return <p className="text-sm text-neutral-600">No votes yet.</p>;

  // The results are last place first, for the reveal.
  const rows = [...r.options].reverse().map((o) => ({
    id: o.id,
    title: o.title,
    first: o.count,
    points: "points" in o ? (o.points ?? 0) : null,
    placed: "placed" in o ? (o.placed ?? 0) : null,
  }));
  const points = r.votingStyle === "points";
  const score = (x: (typeof rows)[number]) => (points ? x.points! : x.first);
  const level = (a: (typeof rows)[number], b: (typeof rows)[number]) => score(a) === score(b) && a.first === b.first && a.placed === b.placed;
  // Those level share a place. A runoff's order isn't its first choices, so there it's just the order.
  const place = (i: number): number => (i > 0 && r.votingStyle !== "ranked" && level(rows[i]!, rows[i - 1]!) ? place(i - 1) : i + 1);
  const most = Math.max(1, ...rows.map(score));
  // The wildcards: who'd go through now, everyone level with the last of them too (src/server/auto-advance.ts).
  let through = 0;
  if (r.categoryId === DGGER.wildcards) {
    through = Math.min(DGGER.wildcardsThrough, rows.length);
    while (through < rows.length && level(rows[through]!, rows[through - 1]!)) through++;
  }
  const shown = all ? rows : rows.slice(0, Math.max(TOP, through));
  const cols = points ? 5 : 3;

  return (
    <Section id="votes-standings" title="Standings" aside={`${number.format(r.totalVotes)} ballots`}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <select className={`${inputClass} w-72! max-w-full`} aria-label="Award" value={r.categoryId} onChange={(e) => setAward(e.currentTarget.value)}>
            {voted.map((x) => (
              <option key={x.categoryId} value={x.categoryId}>
                {x.categoryTitle} ({number.format(x.totalVotes)})
              </option>
            ))}
          </select>
          <span className="text-neutral-600">
            {points
              ? "10 points for first, down to 1 for tenth."
              : r.votingStyle === "ranked"
                ? "In the order the runoff puts them. For who goes through from a group, see the Rounds tab."
                : "One vote each."}{" "}
            Click a name to see the ballots with it.
          </span>
        </div>
        <div className="overflow-x-auto rounded border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-600">
                <th className="w-10 px-3 py-2 text-right font-medium">#</th>
                <th className="px-3 py-2 font-medium">Nominee</th>
                <th className="px-3 py-2 font-medium">{points ? "Points" : r.votingStyle === "ranked" ? "First choices" : "Votes"}</th>
                {points && <th className="px-3 py-2 text-right font-medium">In a top 10</th>}
                {points && <th className="px-3 py-2 text-right font-medium">First places</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {shown.flatMap((x, i) => [
                <tr key={x.id} className="hover:bg-neutral-50">
                  <td className="px-3 py-1.5 text-right text-neutral-600 tabular-nums">{place(rows.indexOf(x))}</td>
                  <td className="px-3 py-1.5">
                    <button type="button" className="text-left hover:underline" onClick={() => onNominee(r.categoryId, x.id)}>
                      {x.title}
                    </button>
                  </td>
                  <td className="w-2/5 px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-14 shrink-0 text-right tabular-nums">{number.format(score(x))}</span>
                      <span className="h-2 bg-neutral-400" style={{ width: `${(score(x) / most) * 75}%` }} />
                    </div>
                  </td>
                  {points && (
                    <td className="px-3 py-1.5 text-right whitespace-nowrap tabular-nums">
                      {number.format(x.placed ?? 0)} <span className="text-neutral-600">({Math.round(((x.placed ?? 0) / r.totalVotes) * 100)}%)</span>
                    </td>
                  )}
                  {points && <td className="px-3 py-1.5 text-right tabular-nums">{number.format(x.first)}</td>}
                </tr>,
                ...(i + 1 === through
                  ? [
                      <tr key="through">
                        <td colSpan={cols} className="border-t-2! border-emerald-700! bg-neutral-50 px-3 py-1 text-xs text-neutral-600">
                          The {through} above would join the groups if voting closed now.
                        </td>
                      </tr>,
                    ]
                  : []),
              ])}
            </tbody>
          </table>
        </div>
        {rows.length > Math.max(TOP, through) && <Button onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</Button>}
      </div>
    </Section>
  );
}

function Stats({ onAward, onFilterIp, ipOn }: { onAward: (id: string) => void; onFilterIp: (ip: string) => void; ipOn: boolean }) {
  const stats = useStats();
  const results = useResults();
  const byAward = new Map((results.data ?? []).map((r) => [r.categoryId, r]));
  if (stats.isPending) return <p className="text-sm">Loading…</p>;
  if (stats.isError) return <ErrorText>Couldn't load the totals: {stats.error.message}</ErrorText>;
  const s = stats.data;
  const most = Math.max(1, ...s.categories.map((c) => c.ballots));

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Table id="categories" title="Ballots per category" head={["Category", "Ballots", "Leading"]}>
          {s.categories.map((c) => (
            <tr key={c.id}>
              <td className="px-3 py-1.5">
                {c.ballots > 0 ? (
                  <button type="button" className="text-left hover:underline" onClick={() => onAward(c.id)}>
                    {c.title}
                  </button>
                ) : (
                  c.title
                )}
              </td>
              <td className="w-1/4 px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-right tabular-nums">{number.format(c.ballots)}</span>
                  <span className="h-2 bg-neutral-400" style={{ width: `${(c.ballots / most) * 100}%` }} />
                </div>
              </td>
              <td className="px-3 py-1.5 text-right text-neutral-700">
                {results.isError ? "Couldn't count" : results.data ? leading(byAward.get(c.id)) : "…"}
              </td>
            </tr>
          ))}
        </Table>
        <div className="space-y-6">
          <Table id="days" title="Ballots per day (UTC)" head={["Day", "Voters", "Ballots"]}>
            {s.days.map((d) => (
              <tr key={d.day}>
                <td className="px-3 py-1.5">{d.day}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{number.format(d.voters)}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{number.format(d.ballots)}</td>
              </tr>
            ))}
          </Table>
          {(ipOn || s.sharedIps.length > 0) && (
          <Table
            id="shared-ips"
            title="Addresses shared by several voters"
            head={["IP", "Voters"]}
            empty="No address has more than one voter."
          >
            {s.sharedIps.map((r) => (
              <tr key={r.ip}>
                <td className="px-3 py-1.5">
                  <button type="button" className="underline" onClick={() => onFilterIp(r.ip)}>
                    {r.ip}
                  </button>
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">{number.format(r.voters)}</td>
              </tr>
            ))}
          </Table>
          )}
        </div>
      </div>
    </>
  );
}

function Table({
  id,
  title,
  head,
  children,
  empty = "Nothing yet.",
}: {
  id: string;
  title: string;
  head: string[];
  children: ReactNode[];
  empty?: string;
}) {
  return (
    <Section id={`votes-${id}`} title={title} aside={children.length}>
      {children.length === 0 ? (
        <p className="px-3 py-3 text-sm text-neutral-600">{empty}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-xs text-neutral-600">
              {head.map((h, i) => (
                <th key={h} className={`px-3 py-1.5 font-medium ${i > 0 ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">{children}</tbody>
        </table>
      )}
    </Section>
  );
}

/** Every ballot whole, one row each, filtered as you type. */
function BallotList({ filter, setFilter, ipOn }: { filter: VoteFilter; setFilter: (f: VoteFilter) => void; ipOn: boolean }) {
  const [page, setPage] = useState(0);
  const [name, setName] = useState(filter.name ?? "");
  const [shown, setShown] = useState(filter);
  // A new filter, from here or a click in the standings: back to the first page.
  if (shown !== filter) {
    setShown(filter);
    setName(filter.name ?? "");
    setPage(0);
  }
  // Typing filters by itself, a moment after the last key.
  useEffect(() => {
    if (name.trim() === (filter.name ?? "")) return;
    const t = setTimeout(() => setFilter({ ...filter, name: name.trim() || undefined }), 300);
    return () => clearTimeout(t);
  }, [name, filter, setFilter]);

  const results = useResults();
  const voted = (results.data ?? []).filter((r) => r.totalVotes > 0);
  const nominees = [...(voted.find((r) => r.categoryId === filter.awardId)?.options ?? [])].sort((a, b) => a.title.localeCompare(b.title));
  const votes = useQuery({
    queryKey: ["votes", page, filter],
    queryFn: () => fetchBallots(page, filter),
    placeholderData: keepPreviousData,
    refetchInterval: 30000,
  });
  const total = votes.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 50));
  const showIp = ipOn || !!filter.ip || !!votes.data?.ballots.some((b) => b.ip);
  const filtered = Object.values(filter).some((v) => v !== undefined);

  return (
    <Section id="votes-list" title="Ballots" aside={votes.data && `${number.format(total)}${filtered ? " found" : ""}`}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            className={`${inputClass} w-72!`}
            placeholder="Voter's name, or part of it"
            aria-label="Voter's name, or part of it"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <select
            className={`${inputClass} w-72!`}
            aria-label="Award"
            value={filter.awardId ?? ""}
            onChange={(e) => setFilter({ ...filter, awardId: e.currentTarget.value || undefined, nomineeId: undefined })}
          >
            <option value="">Every award</option>
            {voted.map((r) => (
              <option key={r.categoryId} value={r.categoryId}>
                {r.categoryTitle}
              </option>
            ))}
          </select>
          <select
            className={`${inputClass} w-72! disabled:bg-neutral-100 disabled:text-neutral-500`}
            aria-label="Voted for"
            disabled={!filter.awardId}
            value={filter.nomineeId ?? ""}
            onChange={(e) => setFilter({ ...filter, nomineeId: e.currentTarget.value || undefined })}
          >
            <option value="">{filter.awardId ? "Voted for anyone" : "Voted for (pick an award first)"}</option>
            {nominees.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
          {filter.ip && <span className="text-sm">From {filter.ip}</span>}
          {filtered && <Button onClick={() => setFilter({})}>Clear</Button>}
        </div>

        {votes.isError && <ErrorText>Couldn't load the ballots: {votes.error.message}</ErrorText>}

        <div className={`overflow-x-auto rounded border border-neutral-200 bg-white ${votes.isPlaceholderData ? "opacity-60" : ""}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-600">
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Voter</th>
                {showIp && <th className="px-3 py-2 font-medium">IP</th>}
                {!filter.awardId && <th className="px-3 py-2 font-medium">Award</th>}
                <th className="px-3 py-2 font-medium">Ballot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {votes.data?.ballots.map((b) => (
                <tr key={`${b.uid}-${b.categoryId}`} className="align-top hover:bg-neutral-50">
                  <td className="px-3 py-1.5 whitespace-nowrap text-neutral-600">{dateTime.format(new Date(b.at))}</td>
                  <td className="px-3 py-1.5">
                    <button type="button" className="hover:underline" title="Only this voter" onClick={() => setFilter({ name: b.name })}>
                      {b.name}
                    </button>
                  </td>
                  {showIp && (
                    <td className="px-3 py-1.5">
                      {b.ip && (
                        <button type="button" className="hover:underline" onClick={() => setFilter({ ip: b.ip! })}>
                          {b.ip}
                        </button>
                      )}
                    </td>
                  )}
                  {!filter.awardId && <td className="px-3 py-1.5">{b.categoryTitle}</td>}
                  <td className="px-3 py-1.5">
                    {b.choices.length === 1 && b.choices[0]!.rank === 1 ? (
                      b.choices[0]!.title
                    ) : (
                      // Equals share their number.
                      <ol className="flex flex-wrap gap-x-4 gap-y-0.5">
                        {b.choices.map((c) => (
                          <li key={c.id} className={c.id === filter.nomineeId ? "font-bold" : ""}>
                            <span className="text-neutral-500 tabular-nums">{c.rank}.</span> {c.title}
                          </li>
                        ))}
                      </ol>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {votes.data?.ballots.length === 0 && <p className="p-6 text-center text-sm text-neutral-600">No ballots found.</p>}
        </div>

        {pages > 1 && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-600">
              Page {page + 1} of {pages}
            </span>
            <div className="flex gap-2">
              <Button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
                Previous
              </Button>
              <Button onClick={() => setPage((p) => p + 1)} disabled={page + 1 >= pages || votes.isPlaceholderData}>
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}

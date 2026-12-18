// DGGer advances by itself when a round closes (StrawWaffle, 2026-12-18), so
// nobody has to be at a computer on Christmas: once the wildcards close, the
// top 5 (and everyone tied at the cut) are drawn into the groups; once the
// last group closes, each group's top 2 (and ties) go to the final.
//
// Each step runs at most once (`internal.autoAdvanced.<step>`), so undoing it
// in the History doesn't make it happen again; an admin can still advance by
// hand in the Rounds tab. It only runs in voting mode, with the round's dates
// set and passed, and once every award being counted has ballots.
import { getCategory, getConfig, getInternal, setInternal } from "@/lib/data/driver";
import { nowS } from "@/lib/util";
import { DGGER, type AdvanceStep, advance, advancePlan, picksWithTies } from "@/server/advance";

const AUTOMATIC = { uid: null, name: "Automatic" };

/** When the step's source round closed, or null if it hasn't (or has no dates). */
async function closedAt(step: AdvanceStep): Promise<number | null> {
  const ids = step === "groups" ? [DGGER.wildcards] : DGGER.groups;
  const closes: number[] = [];
  for (const id of ids) {
    const c = await getCategory(id);
    if (!c?.closesAt) return null;
    closes.push(c.closesAt);
  }
  return Math.max(...closes);
}

const waiting = new Set<string>();

/** One check of both steps. Returns what it did, for the log and the tests. */
export async function autoAdvance(now = nowS()): Promise<string[]> {
  const did: string[] = [];
  if ((await getConfig()).viewingMode !== "voting") return did;
  for (const step of ["groups", "final"] as const) {
    if (await getInternal(`autoAdvanced.${step}`)) continue;
    const closed = await closedAt(step);
    if (closed === null || now <= closed) continue;
    let plan;
    try {
      plan = await advancePlan(step);
    } catch (error) {
      // DGGer isn't split into its groups: nothing to advance.
      continue;
    }
    if (plan.done) {
      // An admin did it by hand: leave it.
      await setInternal(`autoAdvanced.${step}`, `${now} by hand`);
      continue;
    }
    const empty = plan.standings.filter((s) => s.ballots === 0).map((s) => s.award.title);
    if (empty.length) {
      if (!waiting.has(step)) console.warn(`Auto-advance ${step}: waiting, no ballots in ${empty.join(", ")}. Advance by hand in Rounds.`);
      waiting.add(step);
      continue;
    }
    const added = await advance(step, picksWithTies(plan), AUTOMATIC, { everyoneTied: true });
    await setInternal(`autoAdvanced.${step}`, String(now));
    did.push(`${step}: ${added}`);
    console.log(`Auto-advanced DGGer ${step}: ${added} nominees.`);
  }
  return did;
}

/** Checks every minute. */
export function startAutoAdvance() {
  const run = () => autoAdvance().catch((error) => console.error("Auto-advance failed:", error));
  run();
  setInterval(run, 60_000);
}

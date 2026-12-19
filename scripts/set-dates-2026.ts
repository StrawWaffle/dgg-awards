// The 2026 awards' dates, preliminary (StrawWaffle, 2026-12-18, from rinlux's
// plan): days run midnight to midnight Miami time.
//   DGGer wildcards   23 Dec
//   DGGer Group A–E   26, 27, 28, 29, 30 Dec, one a day
//   main vote + final 4–8 Jan 2027 (rinlux, 2026-12-19; maybe closing on the 7th;
//                     the reveal on stream on the 9th)
// Sets the dates only: the mode stays as it is (locked until an admin opens
// voting). Each change is recorded in the History, so it can be undone there,
// and the dates can be changed in Settings and Rounds as usual.
//
//   bun scripts/set-dates-2026.ts [--dry-run]
import { getCategory, getConfig, setSetting, updateCategory } from "@/lib/data/driver";
import { DGGER } from "@/lib/dgger";
import { formatInZone, fromZoneInput } from "@/lib/zoned";
import { record, serverActor } from "@/server/history";

const dry = process.argv.includes("--dry-run");
/** A whole day in Miami time: 00:00 to 23:59:59. */
const day = (date: string) => ({ opensAt: fromZoneInput(`${date}T00:00`)!, closesAt: fromZoneInput(`${date}T23:59`)! + 59 });
const span = (from: string, to: string) => ({ opensAt: day(from).opensAt, closesAt: day(to).closesAt });
const shown = (w: { opensAt: number; closesAt: number }) => `${formatInZone(w.opensAt)} to ${formatInZone(w.closesAt)} Miami time`;

const awards: [string, { opensAt: number; closesAt: number }][] = [
  [DGGER.wildcards, day("2026-12-23")],
  ...DGGER.groups.map((id, i) => [id, day(`2026-12-${26 + i}`)] as [string, { opensAt: number; closesAt: number }]),
];
const main = span("2027-01-04", "2027-01-08");

for (const [id, want] of awards) {
  const c = await getCategory(id);
  if (!c) throw new Error(`no award "${id}"`);
  if (c.opensAt === want.opensAt && c.closesAt === want.closesAt) continue;
  console.log(`${c.title}: ${shown(want)}`);
  if (dry) continue;
  const before = await getCategory(id);
  await updateCategory({ id, ...want });
  const after = await getCategory(id);
  if (before && after) await record(serverActor, { kind: "category", action: "update", label: after.title, categoryId: id, before, after });
}

const before = await getConfig();
if (before.startTime !== String(main.opensAt) || before.endTime !== String(main.closesAt)) {
  console.log(`Main vote: ${shown(main)} (mode stays ${before.viewingMode ?? "unset"})`);
  if (!dry) {
    await setSetting("startTime", String(main.opensAt));
    await setSetting("endTime", String(main.closesAt));
    await record(serverActor, { kind: "settings", action: "update", label: "Settings", before, after: await getConfig() });
  }
}
console.log(dry ? "Dry run: nothing changed." : "Done.");

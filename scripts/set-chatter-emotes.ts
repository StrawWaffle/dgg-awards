// Sets chatters' emotes (and, where given, fixes their names) from a list, as
// one history entry for the emotes and one per renamed nominee.
//
//   bun scripts/set-chatter-emotes.ts <changes.json> [--dry-run]
//
// <changes.json>: [{ "categoryId", "id", "from": <emote now or null>, "to": <emote>,
// "title": <name now>, "newTitle"?: <corrected name> }]. The list is worked out
// from the chat archive: per chatter, the emote used the most times above
// chat's rate, among emotes that are at least 1% of theirs. Anything edited
// since the list was made (emote or name differs) is left alone.
import { backupDatabase, getNominee, setNomineeFields } from "@/lib/data/driver";
import { type ImportedEmote, record, recordNomineeUpdate, serverActor } from "@/server/history";

type Change = { categoryId: string; id: string; from: string | null; to: string; title: string; newTitle?: string };
const [path, flag] = process.argv.slice(2);
if (!path) throw new Error("usage: set-chatter-emotes.ts <changes.json> [--dry-run]");
const dry = flag === "--dry-run";
const changes: Change[] = await Bun.file(path).json();

const ready: Change[] = [];
for (const c of changes) {
  const n = await getNominee(c.categoryId, c.id);
  const why = !n ? "not there" : n.title !== c.title ? `now called ${n.title}` : (n.emote ?? null) !== c.from ? `emote is now ${n.emote}` : null;
  if (why) console.log(`left alone: ${c.categoryId}/${c.title}: ${why}`);
  else ready.push(c);
}
for (const c of ready) console.log(`${c.categoryId.padEnd(16)} ${c.title}${c.newTitle ? ` -> ${c.newTitle}` : ""}: ${c.from ?? "none"} -> ${c.to}`);
console.log(`${ready.length} of ${changes.length}`);
if (dry || ready.length === 0) process.exit(0);

console.log("backup:", await backupDatabase("before-chatter-emotes"));
const emotes: ImportedEmote[] = [];
try {
  for (const c of ready) {
    if (c.newTitle && c.newTitle !== c.title) {
      const before = await getNominee(c.categoryId, c.id);
      await setNomineeFields(c.categoryId, c.id, { title: c.newTitle });
      await recordNomineeUpdate(serverActor, before);
    }
    if (c.to !== c.from) {
      await setNomineeFields(c.categoryId, c.id, { emote: c.to });
      emotes.push({ categoryId: c.categoryId, id: c.id, from: c.from, to: c.to });
    }
  }
} finally {
  await record(serverActor, {
    kind: "import",
    action: "create",
    label: `${emotes.length} chatters' emotes, from this year's chat`,
    after: { categories: [], added: [], nominees: 0, pictures: [], emotes },
  });
}
console.log(`set ${emotes.length} emotes`);

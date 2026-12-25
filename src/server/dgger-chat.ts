// What DGGer's nominees did in chat this year, for their cards: their most used
// emotes. Counted once from the chat archive (scripts/dgger-chat.py), so
// everyone's numbers run to the same day.
// Their flairs are from their latest message (scripts/dgger-flairs.py).
import counts from "@/archive/dgger-2026.json";
import worn from "@/archive/dgger-flairs.json";

export type Flair = { label: string; image: string };
export type ChatYear = { emotes: [name: string, uses: number][]; flairs: Flair[] };

const people = counts.people as unknown as Record<string, Pick<ChatYear, "emotes">>;
const flairs = worn.flairs as Record<string, Flair>;
const flairsOf = (name: string) => ((worn.people as Record<string, string[]>)[name] ?? []).map((f) => flairs[f]!);

/** By destiny.gg name, any capitals; null for someone who wasn't counted. */
export function chatYear(name: string): ChatYear | null {
  const key = name.toLowerCase();
  return Object.hasOwn(people, key) ? { ...people[key]!, flairs: flairsOf(key) } : null;
}

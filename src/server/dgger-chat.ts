// What DGGer's nominees did in chat this year, for their cards: their most used
// emotes, and the biggest emote wave sent their way. Counted once from the chat
// archive (scripts/dgger-chat.py), so everyone's numbers run to the same day.
import counts from "@/archive/dgger-2026.json";

export type ChatYear = { emotes: [name: string, uses: number][]; wave: { emote: string; people: number; day: string } | null };

const people = counts.people as unknown as Record<string, ChatYear>;

/** By destiny.gg name, any capitals; null for someone who wasn't counted. */
export const chatYear = (name: string): ChatYear | null => (Object.hasOwn(people, name.toLowerCase()) ? people[name.toLowerCase()]! : null);

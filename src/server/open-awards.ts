// While an award can be voted on, its list of nominees stays put (StrawWaffle,
// 2026-12-23): someone added can't be ranked by those who voted already, and a
// name changed to someone else takes the first one's votes along. Admins are
// asked before such a change; the answer comes back as `force`.
import { getConfig, getTimings } from "@/lib/data/driver";
import { votableNow } from "@/lib/rounds";
import { nowS } from "@/lib/util";

export const isOpen = async (categoryId: string) => votableNow(await getTimings(), await getConfig(), nowS()).some((a) => a.id === categoryId);

export const OPEN = {
  add: "Voting on this award is open. Whoever has voted already can't rank someone added now, and everyone still ranking gets one more to look at.",
  remove: "Voting on this award is open. People may have this nominee in the ranking they're making; it would disappear from it.",
  rename: "Voting on this award is open. Correcting a name is fine, but votes already cast for this nominee count for whoever it's called after.",
  undo: "Voting on this award is open, and this would change who's in it, or a name. Undo anyway?",
};

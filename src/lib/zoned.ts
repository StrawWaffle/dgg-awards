// The site's dates are set in Miami time (StrawWaffle, 2026-12-18): a voting
// day runs midnight to midnight there, wherever the admin typing it is. The
// browser's <input type="datetime-local"> has no zone, so these convert
// between its "YYYY-MM-DDTHH:mm" and Unix seconds in a given zone.

/** Miami: US Eastern, with daylight saving. */
export const SITE_TIME_ZONE = "America/New_York";
export const SITE_TIME_ZONE_LABEL = "Miami time";

/** A voting day as announced, in Miami's calendar: "December 26" ("Dec 26" when short). */
export const siteDay = (seconds: number, month: "long" | "short" = "long") =>
  new Intl.DateTimeFormat("en-US", { timeZone: SITE_TIME_ZONE, month, day: "numeric" }).format(new Date(seconds * 1000));

/** The same with its weekday: "Sat, Dec 26". */
export const siteWeekday = (seconds: number) =>
  new Intl.DateTimeFormat("en-US", { timeZone: SITE_TIME_ZONE, weekday: "short", month: "short", day: "numeric" }).format(new Date(seconds * 1000));

/** The zone's offset from UTC at an instant, in minutes (Eastern in winter: -300). */
export function offsetMinutes(ms: number, timeZone = SITE_TIME_ZONE) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!, +parts.second!);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

/** Seconds to the input's "YYYY-MM-DDTHH:mm" in the zone; "" for none. */
export function toZoneInput(seconds: number | string | null | undefined, timeZone = SITE_TIME_ZONE) {
  const s = Number(seconds);
  if (!seconds || !Number.isFinite(s) || s <= 0) return "";
  const ms = s * 1000 + offsetMinutes(s * 1000, timeZone) * 60000;
  return new Date(ms).toISOString().slice(0, 16);
}

/** The input's "YYYY-MM-DDTHH:mm", read in the zone, to seconds; undefined for none. */
export function fromZoneInput(value: string, timeZone = SITE_TIME_ZONE) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return undefined;
  const wall = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  // The offset at the wall time read as UTC is close; check it again at the
  // result, which differs only around a daylight-saving change.
  let ms = wall - offsetMinutes(wall, timeZone) * 60000;
  ms = wall - offsetMinutes(ms, timeZone) * 60000;
  return Math.floor(ms / 1000);
}

/** A date and time in the zone, for admins: "Dec 26, 2026, 12:00 AM". */
export function formatInZone(seconds: number | string | null | undefined, timeZone = SITE_TIME_ZONE) {
  const s = Number(seconds);
  if (!seconds || !Number.isFinite(s) || s <= 0) return "not set";
  return new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(s * 1000));
}

/**
 * Who the server's .env makes admin at every sign-in.
 *
 * ADMIN_DGG_USER_IDS (comma-separated destiny.gg user ids, the `userId` from
 * /api/userinfo) is the setting to use: an id never changes hands. When it is
 * set, ADMIN_USERNAMES is ignored. ADMIN_USERNAMES (destiny.gg names) is still
 * honoured while no ids are set, so a deploy can't lock anyone out, but a name
 * can be freed and taken by someone else, so the server warns about it.
 *
 * Admins already marked in the database stay admins either way: this list only
 * adds the flag at sign-in and stops the Admins tab removing them.
 */
export type EnvAdmins = { ids: Set<number>; names: Set<string> };

export function parseEnvAdmins(ids: string | undefined, names: string | undefined): EnvAdmins {
  const idList = split(ids)
    .map(Number)
    .filter((id) => Number.isSafeInteger(id) && id > 0);
  if (idList.length > 0) return { ids: new Set(idList), names: new Set() };
  return { ids: new Set(), names: new Set(split(names).map((name) => name.toLowerCase())) };
}

/** Warnings to log at start, if any. */
export function envAdminWarnings(ids: string | undefined, names: string | undefined): string[] {
  const parsed = parseEnvAdmins(ids, names);
  const bad = split(ids).filter((id) => !/^\d+$/.test(id));
  const warnings: string[] = [];
  if (bad.length > 0) warnings.push(`ADMIN_DGG_USER_IDS: ignored ${bad.length} entr${bad.length === 1 ? "y" : "ies"} that aren't numbers.`);
  if (parsed.ids.size > 0 && split(names).length > 0) {
    warnings.push("ADMIN_USERNAMES is ignored because ADMIN_DGG_USER_IDS is set. Remove it from .env.");
  }
  if (parsed.names.size > 0) {
    warnings.push(
      "Admins are chosen by destiny.gg name (ADMIN_USERNAMES). Set ADMIN_DGG_USER_IDS instead: " +
        "a freed name could be taken by someone else. The ids are on Admin → Admins.",
    );
  }
  return warnings;
}

/** `uid` may come as a string: destiny.gg's stand-in sends one, and so may destiny.gg. */
export function isEnvAdmin(list: EnvAdmins, user: { uid: number | string; name: string }): boolean {
  return list.ids.size > 0 ? list.ids.has(Number(user.uid)) : list.names.has(user.name.toLowerCase());
}

/** The setting that made this user admin, for messages. */
export function envAdminSetting(list: EnvAdmins): string {
  return list.ids.size > 0 ? "ADMIN_DGG_USER_IDS" : "ADMIN_USERNAMES";
}

function split(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

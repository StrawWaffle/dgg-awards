import { expect, test } from "bun:test";
import { envAdminSetting, envAdminWarnings, isEnvAdmin, parseEnvAdmins } from "@/server/env-admins";

test("ids win over names once set", () => {
  const list = parseEnvAdmins("123, 456", "StrawWaffle");
  expect(isEnvAdmin(list, { uid: 123, name: "anyone" })).toBe(true);
  expect(isEnvAdmin(list, { uid: 456, name: "Other" })).toBe(true);
  expect(isEnvAdmin(list, { uid: "456", name: "Other" })).toBe(true);
  // A name on the old list no longer makes anyone admin.
  expect(isEnvAdmin(list, { uid: 999, name: "StrawWaffle" })).toBe(false);
  expect(envAdminSetting(list)).toBe("ADMIN_DGG_USER_IDS");
  expect(envAdminWarnings("123", "StrawWaffle")).toEqual([
    "ADMIN_USERNAMES is ignored because ADMIN_DGG_USER_IDS is set. Remove it from .env.",
  ]);
});

test("names still work while no ids are set, with a warning", () => {
  for (const ids of [undefined, "", " , "]) {
    const list = parseEnvAdmins(ids, " StrawWaffle ,Tester");
    expect(isEnvAdmin(list, { uid: 1, name: "strawwaffle" })).toBe(true);
    expect(isEnvAdmin(list, { uid: 2, name: "TESTER" })).toBe(true);
    expect(isEnvAdmin(list, { uid: 3, name: "Voter" })).toBe(false);
    expect(envAdminSetting(list)).toBe("ADMIN_USERNAMES");
    expect(envAdminWarnings(ids, "StrawWaffle")).toHaveLength(1);
  }
});

test("ids that aren't numbers are dropped, not matched", () => {
  const list = parseEnvAdmins("abc, 12x, -5, 77", undefined);
  expect([...list.ids]).toEqual([77]);
  expect(envAdminWarnings("abc, 12x, -5, 77", undefined)[0]).toContain("ignored 3 entries");
  // Only bad ids: back to names, so a typo can't lock everyone out.
  expect(isEnvAdmin(parseEnvAdmins("abc", "Tester"), { uid: 5, name: "Tester" })).toBe(true);
});

test("nothing set: nobody", () => {
  const list = parseEnvAdmins(undefined, undefined);
  expect(isEnvAdmin(list, { uid: 1, name: "" })).toBe(false);
  expect(envAdminWarnings(undefined, undefined)).toEqual([]);
});

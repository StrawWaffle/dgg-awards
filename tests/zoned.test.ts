import { describe, expect, test } from "bun:test";
import { formatInZone, fromZoneInput, offsetMinutes, toZoneInput } from "@/lib/zoned";

// 2026-12-26 00:00 in Miami (EST, UTC-5) is 05:00 UTC.
const dec26 = Date.UTC(2026, 11, 26, 5) / 1000;

describe("Miami time", () => {
  test("offsets: EST in winter, EDT in summer", () => {
    expect(offsetMinutes(dec26 * 1000)).toBe(-300);
    expect(offsetMinutes(Date.UTC(2026, 6, 1, 12))).toBe(-240);
  });
  test("an input's wall time reads as Miami time, whatever the machine's zone", () => {
    expect(fromZoneInput("2026-12-26T00:00")).toBe(dec26);
    expect(toZoneInput(dec26)).toBe("2026-12-26T00:00");
    expect(fromZoneInput("2026-07-01T00:00")).toBe(Date.UTC(2026, 6, 1, 4) / 1000);
  });
  test("round trips across a daylight-saving change", () => {
    for (const v of ["2026-03-08T01:30", "2026-03-08T03:30", "2026-11-01T00:30", "2026-11-01T03:00"]) {
      expect(toZoneInput(fromZoneInput(v))).toBe(v);
    }
  });
  test("empty in, empty out", () => {
    expect(toZoneInput(null)).toBe("");
    expect(toZoneInput("")).toBe("");
    expect(fromZoneInput("")).toBeUndefined();
    expect(formatInZone(null)).toBe("not set");
    expect(formatInZone(dec26)).toBe("Dec 26, 2026, 12:00 AM");
  });
});

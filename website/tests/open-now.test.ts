import { describe, expect, it } from "vitest";
import { describeOpenStatus } from "@/lib/open-now";

const WEEKDAY = [{ start: "09:00", end: "19:00" }];
const HOURS = { "1": WEEKDAY, "2": WEEKDAY, "3": WEEKDAY, "4": WEEKDAY, "5": WEEKDAY, "6": [{ start: "09:00", end: "14:00" }], "7": [] };
const TZ = "Europe/Belgrade";
// 2026-12-01 is a Tuesday; Belgrade is UTC+1 in winter.
const at = (isoUtc: string) => new Date(isoUtc);

describe("describeOpenStatus", () => {
  it("is open during working hours, with the closing time", () => {
    expect(describeOpenStatus(HOURS, TZ, at("2026-12-01T10:00:00Z"))).toEqual({ isOpen: true, label: "Otvoreno sada · do 19:00" });
  });
  it("opens later today before the first slot", () => {
    expect(describeOpenStatus(HOURS, TZ, at("2026-12-01T06:30:00Z"))?.label).toBe("Zatvoreno · otvaramo danas u 09:00");
  });
  it("is closed at the closing minute and opens tomorrow", () => {
    expect(describeOpenStatus(HOURS, TZ, at("2026-12-01T18:00:00Z"))).toEqual({ isOpen: false, label: "Zatvoreno · otvaramo sutra u 09:00" });
  });
  it("skips closed days: Saturday evening opens on Monday", () => {
    expect(describeOpenStatus(HOURS, TZ, at("2026-12-05T15:00:00Z"))?.label).toBe("Zatvoreno · otvaramo u ponedeljak u 09:00");
  });
  it("uses the clinic's time zone, not the visitor's", () => {
    // 08:30 UTC = 09:30 in Belgrade → open
    expect(describeOpenStatus(HOURS, TZ, at("2026-12-01T08:30:00Z"))?.isOpen).toBe(true);
  });
  it("handles split shifts", () => {
    const split = { "2": [{ start: "14:00", end: "20:00" }, { start: "08:00", end: "12:00" }] };
    expect(describeOpenStatus(split, TZ, at("2026-12-01T11:30:00Z"))?.label).toBe("Zatvoreno · otvaramo danas u 14:00");
  });
  it("returns nothing when the clinic has no hours at all", () => {
    expect(describeOpenStatus({}, TZ, at("2026-12-01T10:00:00Z"))).toBeNull();
  });
});

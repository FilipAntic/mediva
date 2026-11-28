import { describe, expect, it } from "vitest";
import {
  addDays, addMonths, ageInYears, dayRangeUtc, isIsoDate, isoWeekday, monthGrid, startOfIsoWeek, todayIn, utcToZoned, zonedToUtc,
} from "@/lib/dates";

const TZ = "Europe/Belgrade";

describe("timezone conversion (Europe/Belgrade)", () => {
  it("converts winter (CET, UTC+1) and summer (CEST, UTC+2) wall-clock times", () => {
    expect(zonedToUtc("2026-01-15", "09:00", TZ).toISOString()).toBe("2026-01-15T08:00:00.000Z");
    expect(zonedToUtc("2026-07-15", "09:00", TZ).toISOString()).toBe("2026-07-15T07:00:00.000Z");
  });
  it("round-trips UTC → local parts", () => {
    const p = utcToZoned(new Date("2026-07-15T07:30:00Z"), TZ);
    expect(p).toMatchObject({ date: "2026-07-15", time: "09:30", weekday: 3, minutes: 570 });
  });
  it("day ranges are 23h / 25h on DST change days", () => {
    const spring = dayRangeUtc("2026-03-29", TZ);
    const autumn = dayRangeUtc("2026-10-25", TZ);
    expect((spring.end.getTime() - spring.start.getTime()) / 3_600_000).toBe(23);
    expect((autumn.end.getTime() - autumn.start.getTime()) / 3_600_000).toBe(25);
  });
  it("todayIn uses the clinic timezone, not UTC", () => {
    expect(todayIn(TZ, new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01");
  });
});

describe("calendar arithmetic", () => {
  it("validates ISO dates strictly", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("28.02.2026")).toBe(false);
  });
  it("computes weeks Monday-first and month grids of 42 days", () => {
    expect(isoWeekday("2026-11-29")).toBe(7);
    expect(startOfIsoWeek("2026-11-29")).toBe("2026-11-23");
    const grid = monthGrid("2026-11-15");
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe("2026-10-26");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-01");
  });
  it("computes age in full years", () => {
    const dob = new Date("1980-05-10T00:00:00Z");
    expect(ageInYears(dob, "2026-05-09")).toBe(45);
    expect(ageInYears(dob, "2026-05-10")).toBe(46);
  });
});

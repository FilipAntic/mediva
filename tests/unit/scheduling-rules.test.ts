import { describe, expect, it } from "vitest";
import { availableSlots, canTransition, findConflicts, isWithinWorkingHours, overlaps, STATUS_TRANSITIONS } from "@/server/services/scheduling/rules";
import { layoutColumn } from "@/lib/calendar-layout";
import { zonedToUtc } from "@/lib/dates";
import type { WorkingHours } from "@/lib/validation";

const TZ = "Europe/Belgrade";
const t = (time: string, date = "2026-12-01") => zonedToUtc(date, time, TZ);
const WH: WorkingHours = { "1": [{ start: "08:00", end: "12:00" }], "2": [{ start: "08:00", end: "10:00" }, { start: "14:00", end: "16:00" }], "7": [] };

describe("overlaps (half-open intervals)", () => {
  it("treats back-to-back appointments as non-overlapping", () => {
    expect(overlaps({ start: t("09:00"), end: t("09:30") }, { start: t("09:30"), end: t("10:00") })).toBe(false);
    expect(overlaps({ start: t("09:00"), end: t("09:31") }, { start: t("09:30"), end: t("10:00") })).toBe(true);
  });
});

describe("findConflicts", () => {
  const existing = [
    { id: "a", providerId: "p1", resourceId: "c1", status: "scheduled" as const, start: t("09:00"), end: t("10:00") },
    { id: "b", providerId: "p2", resourceId: "c2", status: "cancelled" as const, start: t("09:00"), end: t("10:00") },
    { id: "c", providerId: "p3", resourceId: "c1", status: "confirmed" as const, start: t("11:00"), end: t("12:00") },
  ];
  it("detects provider clashes", () => {
    expect(findConflicts({ providerId: "p1", resourceId: null, start: t("09:30"), end: t("09:45") }, existing)).toEqual([{ appointmentId: "a", reason: "provider" }]);
  });
  it("detects chair clashes for a different provider", () => {
    expect(findConflicts({ providerId: "p9", resourceId: "c1", start: t("11:30"), end: t("12:30") }, existing)).toEqual([{ appointmentId: "c", reason: "resource" }]);
  });
  it("ignores cancelled appointments and the appointment being edited", () => {
    expect(findConflicts({ providerId: "p2", resourceId: "c2", start: t("09:00"), end: t("10:00") }, existing)).toEqual([]);
    expect(findConflicts({ id: "a", providerId: "p1", resourceId: "c1", start: t("09:00"), end: t("10:00") }, existing)).toEqual([]);
  });
});

describe("status transitions", () => {
  it("allows the normal flow and blocks invalid jumps", () => {
    expect(canTransition("scheduled", "confirmed")).toBe(true);
    expect(canTransition("arrived", "in_progress")).toBe(true);
    expect(canTransition("in_progress", "completed")).toBe(true);
    expect(canTransition("completed", "cancelled")).toBe(false);
    expect(canTransition("scheduled", "completed")).toBe(false);
    expect(canTransition("cancelled", "scheduled")).toBe(true);
    expect(STATUS_TRANSITIONS.completed).toEqual([]);
  });
});

describe("availableSlots", () => {
  it("returns aligned slots inside working hours, skipping busy time and past times", () => {
    // 2026-11-30 is a Monday: 08:00–12:00
    const slots = availableSlots({
      date: "2026-11-30", tz: TZ, workingHours: WH, slotIntervalMin: 30, durationMin: 60,
      busy: [{ start: t("09:00", "2026-11-30"), end: t("10:00", "2026-11-30") }],
    }).map((d) => d.toISOString());
    expect(slots).toEqual([t("08:00", "2026-11-30"), t("10:00", "2026-11-30"), t("10:30", "2026-11-30"), t("11:00", "2026-11-30")].map((d) => d.toISOString()));
  });
  it("handles split shifts and closed days", () => {
    const tue = availableSlots({ date: "2026-12-01", tz: TZ, workingHours: WH, slotIntervalMin: 60, durationMin: 60, busy: [] });
    expect(tue.map((d) => d.toISOString())).toEqual([t("08:00"), t("09:00"), t("14:00"), t("15:00")].map((d) => d.toISOString()));
    expect(availableSlots({ date: "2026-12-06", tz: TZ, workingHours: WH, slotIntervalMin: 30, durationMin: 30, busy: [] })).toEqual([]);
  });
  it("excludes slots before notBefore", () => {
    const s = availableSlots({ date: "2026-11-30", tz: TZ, workingHours: WH, slotIntervalMin: 60, durationMin: 60, busy: [], notBefore: t("10:30", "2026-11-30") });
    expect(s.map((d) => d.toISOString())).toEqual([t("11:00", "2026-11-30").toISOString()]);
  });
  it("checks working hours containment", () => {
    expect(isWithinWorkingHours({ start: t("09:00"), end: t("10:00") }, "2026-12-01", WH, TZ)).toBe(true);
    expect(isWithinWorkingHours({ start: t("09:30"), end: t("10:30") }, "2026-12-01", WH, TZ)).toBe(false);
  });
});

describe("layoutColumn", () => {
  it("puts overlapping events side by side and keeps separate clusters full width", () => {
    const out = layoutColumn([
      { id: "a", start: 540, end: 600 },
      { id: "b", start: 570, end: 630 },
      { id: "c", start: 600, end: 660 },
      { id: "d", start: 700, end: 720 },
    ]);
    const byId = Object.fromEntries(out.map((o) => [o.id, o]));
    expect(byId.a).toMatchObject({ lane: 0, lanes: 2 });
    expect(byId.b).toMatchObject({ lane: 1, lanes: 2 });
    expect(byId.c).toMatchObject({ lane: 0, lanes: 2 });
    expect(byId.d).toMatchObject({ lane: 0, lanes: 1 });
  });
});

import { describe, expect, it } from "vitest";
import { ACTIVE_CLINIC_APPOINTMENTS, selectTip, TIPS, type FeatureUsage, type SeenItem, type TipInput } from "@/lib/guide/tips";
import { ALL_PERMISSIONS } from "@/server/auth/permissions";

const NOW = new Date("2031-03-31T12:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);
const NOTHING_USED: FeatureUsage = {
  appointmentCount: ACTIVE_CLINIC_APPOINTMENTS, treatmentPlanCount: 0, followUpContactCount: 0, canConnectGoogleCalendar: true,
  hasSiteModule: true, isSitePublished: false, hasDictationModule: true, isDictationEnabled: true, hasMemberDictated: false,
};
const seen = (itemKey: string, seenAt: Date, closedAt: Date | null = null): SeenItem => ({ itemKey, seenAt, closedAt });
const tipKeyFor = (over: Partial<TipInput> = {}) =>
  selectTip({ seenItems: [], memberSince: daysAgo(100), permissions: new Set(ALL_PERMISSIONS), usage: NOTHING_USED, now: NOW, ...over })?.key ?? null;

describe("choosing a tip", () => {
  it("offers unused features in order, AI dictation last", () => {
    const offered: string[] = [];
    for (let key = tipKeyFor(); key; key = tipKeyFor({ seenItems: offered.map((k) => seen(k, daysAgo(50), daysAgo(50))) })) offered.push(key);
    expect(offered).toEqual(["tip.treatment-plans", "tip.google-calendar", "tip.clinic-site", "tip.follow-up", "tip.ai-dictation"]);
  });

  it("waits 10 days after the last tip was closed", () => {
    const closed = (days: number) => ({ seenItems: [seen("tip.treatment-plans", daysAgo(60), daysAgo(days))] });
    expect(tipKeyFor(closed(9.99))).toBeNull();
    expect(tipKeyFor(closed(10))).toBe("tip.google-calendar");
  });

  it("waits 10 days after a news item and after the member joined", () => {
    expect(tipKeyFor({ seenItems: [seen("news.example", daysAgo(9))] })).toBeNull();
    expect(tipKeyFor({ memberSince: daysAgo(9) })).toBeNull();
    expect(tipKeyFor({ memberSince: daysAgo(10) })).toBe("tip.treatment-plans");
  });

  it("keeps showing an open tip until it is closed", () => {
    expect(tipKeyFor({ seenItems: [seen("tip.clinic-site", daysAgo(1))] })).toBe("tip.clinic-site");
  });

  it("drops an open tip once the feature is used, and still waits with the next one", () => {
    const usage = { ...NOTHING_USED, isSitePublished: true };
    expect(tipKeyFor({ usage, seenItems: [seen("tip.clinic-site", daysAgo(1))] })).toBeNull();
  });

  it("offers nothing the member may not use", () => {
    expect(tipKeyFor({ permissions: new Set() })).toBeNull();
  });

  it("offers nothing when everything is used, or the clinic has only started", () => {
    const allUsed: FeatureUsage = { ...NOTHING_USED, treatmentPlanCount: 1, followUpContactCount: 1, canConnectGoogleCalendar: false, isSitePublished: true, hasMemberDictated: true };
    expect(tipKeyFor({ usage: allUsed })).toBeNull();
    expect(tipKeyFor({ usage: { ...allUsed, treatmentPlanCount: 0, followUpContactCount: 0, appointmentCount: ACTIVE_CLINIC_APPOINTMENTS - 1 } })).toBeNull();
  });

  it("asks a manager to switch dictation on, and only when the plan includes it", () => {
    const usage = { ...NOTHING_USED, treatmentPlanCount: 1, followUpContactCount: 1, canConnectGoogleCalendar: false, isSitePublished: true, isDictationEnabled: false };
    expect(tipKeyFor({ usage })).toBe("tip.ai-dictation-setup");
    expect(tipKeyFor({ usage, permissions: new Set(["clinical.write"]) })).toBeNull();
    expect(tipKeyFor({ usage: { ...usage, hasDictationModule: false } })).toBeNull();
  });

  it("has unique, storable keys and app links", () => {
    expect(new Set(TIPS.map((tip) => tip.key)).size).toBe(TIPS.length);
    for (const tip of TIPS) {
      expect(tip.key).toMatch(/^tip\.[a-z0-9_-]+$/);
      expect(tip.href).toMatch(/^\//);
    }
  });
});

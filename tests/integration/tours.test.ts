import { beforeEach, describe, expect, it } from "vitest";
import { CALENDAR_TOUR, WELCOME_TOUR } from "@/lib/guide/tours";
import { tenantDb } from "@/server/db/tenant-db";
import { getGuideState, markGuideItemSeen, updateGuidePreferences } from "@/server/services/guide";
import { isTourPending, restartTours } from "@/server/services/tours";
import { createTestClinic, createTestLab, expectAppError, type TestClinic } from "../helpers";

describe("the welcome tour for a member", () => {
  let clinic: TestClinic;
  const setJoined = (createdAt: Date) => tenantDb(clinic.tenantId).membership.updateMany({ data: { createdAt } });
  beforeEach(async () => {
    clinic = await createTestClinic("Ture ordinacija");
    await setJoined(new Date("2099-01-01T00:00:00.000Z"));
  });

  it("waits for a new member until they finish or skip it, separately from colleagues", async () => {
    expect(await isTourPending(clinic.dentist, WELCOME_TOUR)).toBe(true);
    await markGuideItemSeen(clinic.dentist, WELCOME_TOUR.key);
    expect(await isTourPending(clinic.dentist, WELCOME_TOUR)).toBe(false);
    expect(await isTourPending(clinic.receptionist, WELCOME_TOUR)).toBe(true);
  });

  it("does not start for a member from before the tour existed", async () => {
    await setJoined(new Date("2026-01-01T00:00:00.000Z"));
    expect(await isTourPending(clinic.dentist, WELCOME_TOUR)).toBe(false);
  });

  it("does not start when tours are switched off, or in a support session", async () => {
    await updateGuidePreferences(clinic.dentist, { tipsEnabled: "on", newsEnabled: "on" });
    expect(await isTourPending(clinic.dentist, WELCOME_TOUR)).toBe(false);
    expect(await isTourPending({ ...clinic.owner, support: { expiresAt: new Date(), reason: null } }, WELCOME_TOUR)).toBe(false);
  });

  it("starts every tour again on request, also for a long-time member who had switched tours off", async () => {
    await setJoined(new Date("2026-01-01T00:00:00.000Z"));
    await markGuideItemSeen(clinic.dentist, WELCOME_TOUR.key);
    await markGuideItemSeen(clinic.dentist, "news.example");
    await updateGuidePreferences(clinic.dentist, { tipsEnabled: "on" });
    await restartTours(clinic.dentist);
    expect(await isTourPending(clinic.dentist, WELCOME_TOUR)).toBe(true);
    expect(await isTourPending(clinic.dentist, CALENDAR_TOUR)).toBe(true);
    expect(await isTourPending(clinic.receptionist, WELCOME_TOUR)).toBe(false);
    // Only the tours change: the other switches and seen news stay as they were.
    expect(await getGuideState(clinic.dentist)).toEqual({
      preferences: { toursEnabled: true, tipsEnabled: true, newsEnabled: false }, seenItemKeys: new Set(["news.example"]),
    });
  });

  it("refuses a restart from a support session", async () => {
    await expectAppError(restartTours({ ...clinic.owner, support: { expiresAt: new Date(), reason: null } }), "FORBIDDEN");
  });

  it("does not start in a laboratory, which has no tours yet", async () => {
    const lab = await createTestLab();
    await tenantDb(lab.tenantId).membership.updateMany({ data: { createdAt: new Date("2099-01-01T00:00:00.000Z") } });
    expect(await isTourPending(lab.owner, WELCOME_TOUR)).toBe(false);
  });
});

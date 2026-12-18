import { beforeEach, describe, expect, it } from "vitest";
import { WELCOME_TOUR } from "@/lib/guide/tours";
import { tenantDb } from "@/server/db/tenant-db";
import { markGuideItemSeen, updateGuidePreferences } from "@/server/services/guide";
import { isTourPending } from "@/server/services/tours";
import { createTestClinic, type TestClinic } from "../helpers";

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
});

import { beforeEach, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { getGuideState, markGuideItemSeen, updateGuidePreferences } from "@/server/services/guide";
import { createTestClinic, expectAppError, type TestClinic } from "../helpers";

const FIRST_SEEN = new Date("2031-03-01T10:00:00.000Z");
const SEEN_AGAIN = new Date("2031-03-02T10:00:00.000Z");
const ALL_ON = { toursEnabled: true, tipsEnabled: true, newsEnabled: true };
const ALL_OFF = { toursEnabled: false, tipsEnabled: false, newsEnabled: false };

describe("in-app guidance state", () => {
  let clinic: TestClinic;
  beforeEach(async () => { clinic = await createTestClinic("Vodič ordinacija"); });

  it("starts with everything on and nothing seen", async () => {
    expect(await getGuideState(clinic.receptionist)).toEqual({ preferences: ALL_ON, seenItemKeys: new Set() });
  });

  it("saves one member's preferences without changing a colleague's", async () => {
    await updateGuidePreferences(clinic.receptionist, { newsEnabled: "on" });
    expect((await getGuideState(clinic.receptionist)).preferences).toEqual({ ...ALL_OFF, newsEnabled: true });
    expect((await getGuideState(clinic.dentist)).preferences).toEqual(ALL_ON);
  });

  it("turns everything off when no box is ticked, and back on again", async () => {
    await updateGuidePreferences(clinic.owner, {});
    expect((await getGuideState(clinic.owner)).preferences).toEqual(ALL_OFF);
    await updateGuidePreferences(clinic.owner, { toursEnabled: "on", tipsEnabled: "on", newsEnabled: "on" });
    expect((await getGuideState(clinic.owner)).preferences).toEqual(ALL_ON);
  });

  it("remembers a seen item once, with the first time, for that member only", async () => {
    await markGuideItemSeen(clinic.owner, "tour.calendar", FIRST_SEEN);
    await markGuideItemSeen(clinic.owner, "tour.calendar", SEEN_AGAIN);
    const items = await tenantDb(clinic.tenantId).guideSeenItem.findMany();
    expect(items).toEqual([expect.objectContaining({ membershipId: clinic.owner.membershipId, itemKey: "tour.calendar", seenAt: FIRST_SEEN })]);
    expect((await getGuideState(clinic.dentist)).seenItemKeys.size).toBe(0);
  });

  it.each([null, "", "calendar", "tour.", "other.calendar", `tip.${"a".repeat(80)}`])("refuses the invalid item key %j", async (itemKey) => {
    await expectAppError(markGuideItemSeen(clinic.owner, itemKey), "VALIDATION");
  });

  it("shows support nothing, stores nothing for it and refuses preference changes", async () => {
    const support = { ...clinic.owner, support: { expiresAt: SEEN_AGAIN, reason: null } };
    await markGuideItemSeen(support, "tour.calendar");
    expect(await getGuideState(support)).toEqual({ preferences: ALL_OFF, seenItemKeys: new Set() });
    expect(await tenantDb(clinic.tenantId).guideSeenItem.count()).toBe(0);
    await expectAppError(updateGuidePreferences(support, ALL_ON), "FORBIDDEN");
  });
});

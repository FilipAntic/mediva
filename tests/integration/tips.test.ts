import { beforeEach, describe, expect, it } from "vitest";
import type { TenantContext } from "@/server/auth/context";
import { tenantDb } from "@/server/db/tenant-db";
import { markGuideItemSeen, updateGuidePreferences } from "@/server/services/guide";
import { closeTip, getDashboardTip } from "@/server/services/tips";
import { createFreeClinic, createTestClinic, expectAppError, type TestClinic } from "../helpers";

const JOINED = new Date("2031-01-01T10:00:00.000Z");
const NOW = new Date("2031-03-01T10:00:00.000Z");
const NINE_DAYS_LATER = new Date("2031-03-10T10:00:00.000Z");
const TEN_DAYS_LATER = new Date("2031-03-11T10:00:00.000Z");
const joinedLongAgo = (tenantId: string) => tenantDb(tenantId).membership.updateMany({ data: { createdAt: JOINED } });
const tipAt = (ctx: TenantContext, now: Date) => getDashboardTip(ctx, { isGoogleCalendarAvailable: true, now });

describe("dashboard tip", () => {
  let clinic: TestClinic;
  beforeEach(async () => {
    clinic = await createTestClinic("Saveti ordinacija");
    await joinedLongAgo(clinic.tenantId);
  });

  it("offers Google Calendar to a doctor who has not connected it, not to the receptionist", async () => {
    expect(await tipAt(clinic.dentist, NOW)).toMatchObject({ key: "tip.google-calendar", isFirstShow: true });
    expect((await tipAt(clinic.receptionist, NOW))?.key).not.toBe("tip.google-calendar");
  });

  it("skips Google Calendar where the feature is not configured", async () => {
    const tip = await getDashboardTip(clinic.dentist, { isGoogleCalendarAvailable: false, now: NOW });
    expect(tip?.key).not.toBe("tip.google-calendar");
  });

  it("stays after it was shown, and after closing gives way to the next one only 10 days later", async () => {
    await markGuideItemSeen(clinic.owner, "tip.google-calendar", NOW);
    expect(await tipAt(clinic.owner, NOW)).toMatchObject({ key: "tip.google-calendar", isFirstShow: false });
    await closeTip(clinic.owner, "tip.google-calendar", NOW);
    expect(await tipAt(clinic.owner, NINE_DAYS_LATER)).toBeNull();
    expect((await tipAt(clinic.owner, TEN_DAYS_LATER))?.key).toBe("tip.clinic-site");
  });

  it("offers a Free clinic nothing that its plan does not include", async () => {
    const free = await createFreeClinic();
    await joinedLongAgo(free.tenantId);
    await closeTip(free.owner, "tip.google-calendar", JOINED);
    expect(await tipAt(free.owner, NOW)).toBeNull();
  });

  it("shows nothing when the member switched tips off, or in a support session", async () => {
    await updateGuidePreferences(clinic.dentist, { toursEnabled: "on", newsEnabled: "on" });
    expect(await tipAt(clinic.dentist, NOW)).toBeNull();
    expect(await tipAt({ ...clinic.owner, support: { expiresAt: NOW, reason: null } }, NOW)).toBeNull();
  });

  it("refuses to close an unknown tip", async () => {
    await expectAppError(closeTip(clinic.owner, "tip.unknown"), "NOT_FOUND");
  });
});

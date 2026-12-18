import { beforeEach, describe, expect, it } from "vitest";
import type { TenantContext } from "@/server/auth/context";
import { tenantDb } from "@/server/db/tenant-db";
import { markGuideItemSeen, updateGuidePreferences } from "@/server/services/guide";
import { getMemberNews, markAllNewsSeen } from "@/server/services/news";
import { createTestClinic, type TestClinic } from "../helpers";

const BEFORE_ALL_NEWS = new Date("2026-01-01T00:00:00.000Z");
const AFTER_CURRENT_NEWS = new Date("2099-01-01T00:00:00.000Z");
const keysOf = async (ctx: TenantContext) => (await getMemberNews(ctx)).items.map((item) => item.key);

describe("member news", () => {
  let clinic: TestClinic;
  const setJoined = (createdAt: Date) => tenantDb(clinic.tenantId).membership.updateMany({ data: { createdAt } });
  beforeEach(async () => {
    clinic = await createTestClinic("Novosti ordinacija");
    await setJoined(BEFORE_ALL_NEWS);
  });

  it("gives doctors the Google Calendar news, and the receptionist only what they can use", async () => {
    expect(await keysOf(clinic.dentist)).toContain("news.google-calendar");
    const receptionistKeys = await keysOf(clinic.receptionist);
    expect(receptionistKeys).toContain("news.quick-patient");
    expect(receptionistKeys).not.toContain("news.google-calendar");
  });

  it("gives a new member no old news", async () => {
    await setJoined(AFTER_CURRENT_NEWS);
    expect(await getMemberNews(clinic.dentist)).toEqual({ items: [], unreadCount: 0, highlight: null });
  });

  it("drops the dashboard card and lowers the count once the item is closed", async () => {
    const before = await getMemberNews(clinic.dentist);
    expect(before.highlight?.key).toBe("news.google-calendar");
    await markGuideItemSeen(clinic.dentist, "news.google-calendar");
    const after = await getMemberNews(clinic.dentist);
    expect(after.highlight?.key).not.toBe("news.google-calendar");
    expect(after.unreadCount).toBe(before.unreadCount - 1);
  });

  it("marks everything as seen for that member only, and keeps the list readable", async () => {
    await markAllNewsSeen(clinic.dentist);
    const news = await getMemberNews(clinic.dentist);
    expect(news.unreadCount).toBe(0);
    expect(news.items.length).toBeGreaterThan(0);
    expect((await getMemberNews(clinic.receptionist)).unreadCount).toBeGreaterThan(0);
  });

  it("asks for no attention when the member switched news off", async () => {
    await updateGuidePreferences(clinic.dentist, { toursEnabled: "on", tipsEnabled: "on" });
    const news = await getMemberNews(clinic.dentist);
    expect(news).toMatchObject({ unreadCount: 0, highlight: null });
    expect(news.items.length).toBeGreaterThan(0);
  });

  it("is empty in a support session", async () => {
    const support = { ...clinic.owner, support: { expiresAt: AFTER_CURRENT_NEWS, reason: null } };
    expect((await getMemberNews(support)).items).toEqual([]);
  });
});

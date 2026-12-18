import { shouldStartTour, TOURS, type Tour } from "@/lib/guide/tours";
import type { TenantContext } from "../auth/context";
import { tenantDb } from "../db/tenant-db";
import { forbidden } from "../errors";

/** Whether this tour should start by itself for this member (dental clinics only so far). Finishing or skipping it marks it as seen. */
export async function isTourPending(ctx: TenantContext, tour: Tour): Promise<boolean> {
  if (ctx.support || ctx.vertical !== "dental") return false;
  const member = await tenantDb(ctx.tenantId).membership.findFirst({
    where: { id: ctx.membershipId },
    select: {
      createdAt: true,
      guidePreferences: { select: { toursEnabled: true, toursRestartedAt: true } },
      guideSeenItems: { where: { itemKey: tour.key }, select: { itemKey: true } },
    },
  });
  if (!member) return false;
  return shouldStartTour(tour, {
    isEnabled: member.guidePreferences?.toursEnabled ?? true,
    hasSeen: member.guideSeenItems.length > 0,
    hasRestarted: !!member.guidePreferences?.toursRestartedAt,
    memberSince: member.createdAt,
  });
}

/** "Pokreni ponovo": every tour starts again the next time its page is opened, also for long-time members. */
export async function restartTours(ctx: TenantContext, now = new Date()): Promise<void> {
  if (ctx.support) throw forbidden("Podrška ne može da menja lična podešavanja.");
  const id = { tenantId: ctx.tenantId, membershipId: ctx.membershipId };
  const restarted = { toursEnabled: true, toursRestartedAt: now };
  await tenantDb(ctx.tenantId).$transaction(async (tx) => {
    await tx.guidePreferences.upsert({ where: { tenantId_membershipId: id }, create: { ...id, ...restarted }, update: restarted });
    await tx.guideSeenItem.deleteMany({ where: { membershipId: ctx.membershipId, itemKey: { in: TOURS.map((tour) => tour.key) } } });
  });
}

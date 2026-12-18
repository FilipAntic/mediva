import { shouldStartTour, type Tour } from "@/lib/guide/tours";
import type { TenantContext } from "../auth/context";
import { tenantDb } from "../db/tenant-db";

/** Whether this tour should start by itself for this member. Finishing or skipping it marks it as seen. */
export async function isTourPending(ctx: TenantContext, tour: Tour): Promise<boolean> {
  if (ctx.support) return false;
  const member = await tenantDb(ctx.tenantId).membership.findFirst({
    where: { id: ctx.membershipId },
    select: {
      createdAt: true,
      guidePreferences: { select: { toursEnabled: true } },
      guideSeenItems: { where: { itemKey: tour.key }, select: { itemKey: true } },
    },
  });
  if (!member) return false;
  return shouldStartTour(tour, {
    isEnabled: member.guidePreferences?.toursEnabled ?? true,
    hasSeen: member.guideSeenItems.length > 0,
    memberSince: member.createdAt,
  });
}

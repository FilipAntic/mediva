import { findOpenTipKey, isNewTipDue, selectTip, TIPS, type FeatureUsage, type Tip } from "@/lib/guide/tips";
import { hasModule, type TenantContext } from "../auth/context";
import { tenantDb } from "../db/tenant-db";
import { notFound } from "../errors";

export interface TipDeps {
  isGoogleCalendarAvailable: boolean;
  now: Date;
}

/** What the dashboard card needs (a Tip also holds a function, which cannot be sent to the browser). */
export interface DashboardTip {
  key: Tip["key"];
  title: string;
  body: string;
  isFirstShow: boolean;
}

/** The one tip for this member's dashboard, if any. Usage is counted only when a tip may be shown at all. */
export async function getDashboardTip(ctx: TenantContext, deps: TipDeps): Promise<DashboardTip | null> {
  if (ctx.support) return null;
  const member = await tenantDb(ctx.tenantId).membership.findFirst({
    where: { id: ctx.membershipId },
    select: {
      createdAt: true,
      provider: { select: { active: true } },
      googleCalendar: { select: { id: true } },
      guidePreferences: { select: { tipsEnabled: true } },
      guideSeenItems: { select: { itemKey: true, seenAt: true, closedAt: true } },
    },
  });
  if (!member || member.guidePreferences?.tipsEnabled === false) return null;
  const { createdAt: memberSince, guideSeenItems: seenItems } = member;
  if (!findOpenTipKey(seenItems) && !isNewTipDue(seenItems, memberSince, deps.now)) return null;

  const canConnectGoogleCalendar = deps.isGoogleCalendarAvailable && !!member.provider?.active && !member.googleCalendar;
  const usage = { ...(await countFeatureUsage(ctx)), canConnectGoogleCalendar };
  const tip = selectTip({ seenItems, memberSince, permissions: ctx.permissions, usage, now: deps.now });
  if (!tip) return null;
  return { key: tip.key, title: tip.title, body: tip.body, isFirstShow: !seenItems.some((item) => item.itemKey === tip.key) };
}

async function countFeatureUsage(ctx: TenantContext): Promise<Omit<FeatureUsage, "canConnectGoogleCalendar">> {
  const db = tenantDb(ctx.tenantId);
  const [appointmentCount, treatmentPlanCount, followUpContactCount, site, settings, memberDictation] = await Promise.all([
    db.appointment.count(),
    db.treatmentPlan.count(),
    db.followUpContact.count(),
    db.clinicSite.findFirst({ select: { status: true } }),
    db.tenantSettings.findFirst({ select: { aiDictationEnabled: true } }),
    db.aITranscription.findFirst({ where: { createdById: ctx.userId }, select: { id: true } }),
  ]);
  return {
    appointmentCount,
    treatmentPlanCount,
    followUpContactCount,
    hasSiteModule: hasModule(ctx, "website"),
    isSitePublished: site?.status === "published",
    hasDictationModule: hasModule(ctx, "ai_dictation"),
    isDictationEnabled: settings?.aiDictationEnabled ?? false,
    hasMemberDictated: memberDictation !== null,
  };
}

/** The member closed or followed the tip: it never comes back. Returns the tip, so the caller knows where it leads. */
export async function closeTip(ctx: TenantContext, tipKey: string, now = new Date()): Promise<Tip> {
  const tip = TIPS.find((candidate) => candidate.key === tipKey);
  if (!tip) throw notFound("Savet nije pronađen.");
  if (ctx.support) return tip;
  const id = { tenantId: ctx.tenantId, membershipId: ctx.membershipId, itemKey: tip.key };
  await tenantDb(ctx.tenantId).guideSeenItem.upsert({
    where: { tenantId_membershipId_itemKey: id },
    create: { ...id, seenAt: now, closedAt: now },
    update: { closedAt: now },
  });
  return tip;
}

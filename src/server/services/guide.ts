import { z } from "zod";
import { checkbox } from "@/lib/validation";
import type { TenantContext } from "../auth/context";
import { tenantDb } from "../db/tenant-db";
import { forbidden } from "../errors";
import { parseInput } from "../validate";

export interface GuidePreferences {
  toursEnabled: boolean;
  tipsEnabled: boolean;
  newsEnabled: boolean;
}

export interface GuideState {
  preferences: GuidePreferences;
  seenItemKeys: ReadonlySet<string>;
}

/** The dashboard's "Početak rada" list, once the member has hidden it. */
export const ONBOARDING_CHECKLIST_KEY = "checklist.onboarding";

const DEFAULT_PREFERENCES: GuidePreferences = { toursEnabled: true, tipsEnabled: true, newsEnabled: true };
/** Platform support works in someone else's clinic without a membership: no guidance, nothing to remember. */
const SUPPORT_PREFERENCES: GuidePreferences = { toursEnabled: false, tipsEnabled: false, newsEnabled: false };

const preferencesSchema = z.object({ toursEnabled: checkbox, tipsEnabled: checkbox, newsEnabled: checkbox });
const ITEM_KEY_MAX_LENGTH = 80;
const itemKeySchema = z.string().max(ITEM_KEY_MAX_LENGTH).regex(/^(tour|tip|news|checklist)\.[a-z0-9_-]+$/);

/** What this member wants to be shown, and what they have already seen. */
export async function getGuideState(ctx: TenantContext): Promise<GuideState> {
  if (ctx.support) return { preferences: SUPPORT_PREFERENCES, seenItemKeys: new Set() };
  const db = tenantDb(ctx.tenantId);
  const where = { membershipId: ctx.membershipId };
  const [preferences, seenItems] = await Promise.all([
    db.guidePreferences.findFirst({ where, select: { toursEnabled: true, tipsEnabled: true, newsEnabled: true } }),
    db.guideSeenItem.findMany({ where, select: { itemKey: true } }),
  ]);
  return { preferences: preferences ?? DEFAULT_PREFERENCES, seenItemKeys: new Set(seenItems.map((item) => item.itemKey)) };
}

/** Each member decides only for themselves, so no permission is needed. */
export async function updateGuidePreferences(ctx: TenantContext, raw: unknown): Promise<void> {
  if (ctx.support) throw forbidden("Podrška ne može da menja lična podešavanja.");
  const input = parseInput(preferencesSchema, raw);
  const id = { tenantId: ctx.tenantId, membershipId: ctx.membershipId };
  await tenantDb(ctx.tenantId).guidePreferences.upsert({
    where: { tenantId_membershipId: id },
    create: { ...id, ...input },
    update: input,
  });
}

/** Remember that the member saw or closed an item. Repeating it keeps the first time. */
export async function markGuideItemSeen(ctx: TenantContext, rawItemKey: unknown, now = new Date()): Promise<void> {
  const itemKey = parseInput(itemKeySchema, rawItemKey);
  if (ctx.support) return;
  await tenantDb(ctx.tenantId).guideSeenItem.createMany({
    data: [{ tenantId: ctx.tenantId, membershipId: ctx.membershipId, itemKey, seenAt: now }],
    skipDuplicates: true,
  });
}

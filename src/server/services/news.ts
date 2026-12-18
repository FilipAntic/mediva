import { cache } from "react";
import { newsFor, type NewsItem } from "@/lib/guide/whats-new";
import type { TenantContext } from "../auth/context";
import { tenantDb } from "../db/tenant-db";

export interface MemberNews {
  items: (NewsItem & { isUnread: boolean })[];
  /** 0 when the member switched news off: the list stays readable, nothing calls for attention. */
  unreadCount: number;
  /** The one item to show as a card on the dashboard. */
  highlight: NewsItem | null;
}

const NO_NEWS: MemberNews = { items: [], unreadCount: 0, highlight: null };

/** News for this member. Cached per request: the header and the dashboard both need it. */
export const getMemberNews = cache(async (ctx: TenantContext): Promise<MemberNews> => {
  if (ctx.support) return NO_NEWS;
  const member = await tenantDb(ctx.tenantId).membership.findFirst({
    where: { id: ctx.membershipId },
    select: {
      createdAt: true,
      provider: { select: { active: true } },
      guidePreferences: { select: { newsEnabled: true } },
      guideSeenItems: { select: { itemKey: true } },
    },
  });
  if (!member) return NO_NEWS;
  const seenKeys = new Set(member.guideSeenItems.map((item) => item.itemKey));
  const items = newsFor({
    vertical: ctx.vertical,
    permissions: ctx.permissions,
    isProvider: member.provider?.active ?? false,
    memberSince: member.createdAt,
  }).map((item) => ({ ...item, isUnread: !seenKeys.has(item.key) }));
  if (member.guidePreferences?.newsEnabled === false) return { items, unreadCount: 0, highlight: null };
  const unread = items.filter((item) => item.isUnread);
  return { items, unreadCount: unread.length, highlight: unread.find((item) => item.isHighlighted) ?? null };
});

/** The member opened the news page: everything on it counts as seen. */
export async function markAllNewsSeen(ctx: TenantContext, now = new Date()): Promise<void> {
  const unread = (await getMemberNews(ctx)).items.filter((item) => item.isUnread);
  if (unread.length === 0) return;
  await tenantDb(ctx.tenantId).guideSeenItem.createMany({
    data: unread.map((item) => ({ tenantId: ctx.tenantId, membershipId: ctx.membershipId, itemKey: item.key, seenAt: now })),
    skipDuplicates: true,
  });
}

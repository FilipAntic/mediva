import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { listNotifications } from "@/server/services/followup/tasks";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { MarkRead } from "./mark-read";

export const metadata: Metadata = { title: "Obaveštenja" };

export default async function NotificationsPage() {
  const ctx = await requireTenantContext();
  const items = await listNotifications(ctx, 50);
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Obaveštenja" description={unread ? `${unread} nepročitanih` : "Sve je pročitano"} actions={unread > 0 && <MarkRead />} />
      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon={<Bell />} title="Nema obaveštenja" description="Ovde stižu obaveštenja, npr. kada vam neko dodeli zadatak." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li key={n.id} className={cn("relative px-5 py-3 hover:bg-slate-50", !n.readAt && "bg-teal-50/50")}>
                {n.link ? <Link href={n.link} className="font-medium text-slate-900 after:absolute after:inset-0 after:content-['']">{n.title}</Link> : <p className="font-medium">{n.title}</p>}
                {n.body && <p className="text-sm text-slate-600">{n.body}</p>}
                <p className="text-xs text-slate-500">{formatDateTime(n.createdAt, ctx.timezone)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

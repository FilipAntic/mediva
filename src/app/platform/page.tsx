import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { requirePlatformAdmin } from "@/server/auth/session";
import { listTenantsForPlatform } from "@/server/services/platform";
import { prisma } from "@/server/db/client";
import { MODULES } from "@/server/modules";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { formatDate, formatDateTime } from "@/lib/dates";
import { PLANS } from "@/server/plans";

export const metadata: Metadata = { title: "Ordinacije" };

const TZ = "Europe/Belgrade";

export default async function PlatformHome() {
  const p = await requirePlatformAdmin();
  const [tenants, newLeads, openUpgrades] = await Promise.all([
    listTenantsForPlatform(p),
    prisma.lead.count({ where: { status: "new" } }),
    prisma.upgradeRequest.count({ where: { status: "open" } }),
  ]);
  const active = tenants.filter((t) => t.status === "active").length;
  return (
    <div>
      <PageHeader
        title="Ordinacije"
        description={`${tenants.length} ukupno · ${active} aktivnih`}
        actions={<>
          <LinkButton href="/platform/growth" variant="secondary">Rast i paketi{openUpgrades ? ` (${openUpgrades})` : ""}</LinkButton>
          <LinkButton href="/platform/leads" variant="secondary">Zahtevi sa sajta{newLeads ? ` (${newLeads})` : ""}</LinkButton>
          <LinkButton href="/platform/tenants/new"><Plus className="size-4" aria-hidden /> Nova ordinacija</LinkButton>
        </>}
      />
      <Card className="overflow-x-auto">
        {tenants.length === 0 ? (
          <EmptyState icon={<Building2 />} title="Još nema ordinacija" description="Dodajte prvu ordinaciju i pozovite vlasnika." />
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Ordinacija</th>
                <th className="px-4 py-2.5 font-medium">Paket i moduli</th>
                <th className="px-4 py-2.5 text-right font-medium">Zaposleni</th>
                <th className="px-4 py-2.5 text-right font-medium">Pacijenti</th>
                <th className="px-4 py-2.5 text-right font-medium">AI ovaj mesec</th>
                <th className="px-4 py-2.5 font-medium">Poslednja aktivnost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenants.map((t) => (
                <tr key={t.id} className="relative hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/platform/tenants/${t.id}`} className="font-medium text-slate-900 after:absolute after:inset-0 after:content-['']">{t.name}</Link>
                    <span className="block text-xs text-slate-500">{t.slug} · od {formatDate(t.createdAt, TZ)}</span>
                    {t.status === "suspended" && <Badge tone="red" className="mt-1">Suspendovana</Badge>}
                  </td>
                  <td className="px-4 py-3">
                    <span className="block text-slate-700">{PLANS[t.plan].name}{t.subscriptionStatus && t.subscriptionStatus !== "active" ? ` (${t.subscriptionStatus === "cancelled" ? "otkazan" : "kasni"})` : ""}{t.origin === "self_signup" ? " · samostalno" : ""}</span>
                    <span className="block text-xs text-slate-500">{t.activeModules.map((m) => MODULES[m].label).join(" · ") || "samo osnovno"}</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.staff}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.patients}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{t.aiThisMonth.notes ? `${t.aiThisMonth.notes} bel. · ${t.aiThisMonth.minutes} min` : "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{t.lastActiveAt ? formatDateTime(t.lastActiveAt, TZ) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="mt-3 text-xs text-slate-500">Prikazani su samo podaci o ordinacijama i zbirni brojevi. Platforma nema pristup kartonima pacijenata.</p>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listPlans } from "@/server/services/clinical/plans";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { tenantDb } from "@/server/db/tenant-db";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, NoPermission } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { t } from "@/i18n";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { PlanMetaForm } from "./plan-widgets";
import { createPlanAction } from "./actions";

export const metadata: Metadata = { title: "Plan terapije" };

const TONE = { active: "teal", completed: "green", cancelled: "neutral" } as const;

export default async function PlansPage({ params }: PageProps<"/patients/[id]/plans">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinical.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const plans = await loadOrNotFound(listPlans(ctx, id));
  const providers = can(ctx, "clinical.write")
    ? await tenantDb(ctx.tenantId).provider.findMany({ where: { active: true }, select: { id: true, displayName: true }, orderBy: { displayName: "asc" } })
    : [];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        {plans.length === 0 ? (
          <Card><EmptyState icon={<ClipboardList />} title="Nema planova terapije" description="Napravite plan da biste evidentirali predložene intervencije, cene i redosled." /></Card>
        ) : (
          plans.map((p) => {
            const pct = p.totals.itemCount ? Math.round((p.totals.completedCount / p.totals.itemCount) * 100) : 0;
            return (
              <Link key={p.id} href={`/patients/${id}/plans/${p.id}`} className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-300">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-medium text-slate-900">{p.title} <Badge tone={TONE[p.status]}>{t.planStatus[p.status]}</Badge></p>
                    <p className="text-sm text-slate-500">{formatDate(p.createdAt, ctx.timezone)}{p.provider ? ` · ${p.provider.displayName}` : ""}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold tabular-nums">{formatMoney(p.totals.total)}</p>
                    <p className="text-xs text-slate-500">preostalo {formatMoney(p.totals.remaining)}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs text-slate-500">
                  <div className="h-1.5 flex-1 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-green-600" style={{ width: `${pct}%` }} /></div>
                  {p.totals.completedCount}/{p.totals.itemCount} stavki
                </div>
              </Link>
            );
          })
        )}
      </div>
      {can(ctx, "clinical.write") && (
        <Card className="h-fit">
          <CardHeader title="Novi plan terapije" />
          <CardBody><PlanMetaForm action={createPlanAction.bind(null, id)} providers={providers} submitLabel="Napravi plan" /></CardBody>
        </Card>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Printer } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPlan } from "@/server/services/clinical/plans";
import { listProcedures } from "@/server/services/catalog";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { tenantDb } from "@/server/db/tenant-db";
import { notFound } from "next/navigation";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, NoPermission } from "@/components/ui/page";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { PlanItemForm } from "@/components/dental/plan-item-form";
import { t } from "@/i18n";
import { formatDate } from "@/lib/dates";
import { formatSurfaces } from "@/lib/dental";
import { formatMoney } from "@/lib/money";
import { PlanMetaForm, StatusButtons } from "../plan-widgets";
import { addItemAction, itemStatusAction, planStatusAction, updateItemAction, updatePlanAction } from "../actions";

export const metadata: Metadata = { title: "Plan terapije" };

const ITEM_TONE: Record<string, BadgeTone> = { planned: "blue", in_progress: "amber", completed: "green", postponed: "violet", cancelled: "neutral" };
const PRIORITY_TONE: Record<string, BadgeTone> = { high: "red", normal: "neutral", low: "neutral" };

export default async function PlanPage({ params }: PageProps<"/patients/[id]/plans/[planId]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinical.read")) return <NoPermission />;
  const { id: rawId, planId: rawPlan } = await params;
  const id = uuidParam(rawId);
  const planId = uuidParam(rawPlan);
  const plan = await loadOrNotFound(getPlan(ctx, planId));
  if (plan.patientId !== id) notFound();
  const canWrite = can(ctx, "clinical.write");
  const editable = canWrite && plan.status === "active";
  const [procedures, providers] = canWrite
    ? await Promise.all([
        listProcedures(ctx, { activeOnly: true }),
        tenantDb(ctx.tenantId).provider.findMany({ where: { active: true }, select: { id: true, displayName: true }, orderBy: { displayName: "asc" } }),
      ])
    : [[], []];
  const procOptions = procedures.map((p) => ({ id: p.id, name: p.name, defaultPrice: p.defaultPrice?.toFixed(2) ?? null, scope: p.scope }));
  const base = `/patients/${id}/plans/${planId}`;
  const hasOpen = plan.items.some((i) => ["planned", "in_progress", "postponed"].includes(i.status));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/patients/${id}/plans`} className="text-sm text-slate-500 hover:text-slate-800">← Svi planovi</Link>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold">{plan.title} <Badge tone={plan.status === "active" ? "teal" : plan.status === "completed" ? "green" : "neutral"}>{t.planStatus[plan.status]}</Badge></h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LinkButton href={`${base}/print`} variant="secondary" size="sm" target="_blank"><Printer aria-hidden />Verzija za pacijenta</LinkButton>
          {canWrite && plan.status === "active" && (
            <StatusButtons options={[
              ...(!hasOpen ? [{ label: "Označi plan završenim", action: planStatusAction.bind(null, id, planId, "completed") }] : []),
              { label: "Otkaži plan", action: planStatusAction.bind(null, id, planId, "cancelled"), danger: true },
            ]} />
          )}
          {canWrite && plan.status !== "active" && (
            <StatusButtons options={[{ label: "Ponovo aktiviraj", action: planStatusAction.bind(null, id, planId, "active") }]} />
          )}
        </div>
      </div>

      <section aria-label="Iznosi" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Ukupno (bez otkazanih)", formatMoney(plan.totals.total)],
          ["Završeno", formatMoney(plan.totals.completed)],
          ["Preostalo", formatMoney(plan.totals.remaining)],
          ["Stavke", `${plan.totals.completedCount} / ${plan.totals.itemCount}`],
        ].map(([label, value]) => (
          <Card key={label} className="p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></Card>
        ))}
      </section>
      {plan.totals.unpricedCount > 0 && <p className="text-sm text-amber-700">{plan.totals.unpricedCount} stavki nema cenu i nisu uračunate u iznos.</p>}

      <Card className="overflow-hidden">
        <CardHeader title="Stavke plana" />
        {plan.items.length === 0 ? (
          <EmptyState title="Plan još nema stavki" description={editable ? "Dodajte prvu intervenciju ispod." : undefined} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {plan.items.map((item, idx) => {
              const closed = item.status === "completed" || item.status === "cancelled";
              const statusAction = (_status: string) => itemStatusAction.bind(null, id, planId, item.id);
              return (
                <li key={item.id} className="px-5 py-3">
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="w-6 pt-0.5 text-sm tabular-nums text-slate-400">{idx + 1}.</span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-medium ${item.status === "cancelled" ? "text-slate-400 line-through" : "text-slate-900"}`}>
                        {item.toothNumber && <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">{item.toothNumber}{item.surfaces.length ? ` ${formatSurfaces(item.surfaces, item.toothNumber)}` : ""}</span>}
                        {item.description}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {[
                          item.plannedVisits > 1 ? `${item.plannedVisits} posete` : null,
                          item.provider?.displayName,
                          item.estimatedDate ? `okvirno ${formatDate(item.estimatedDate, "UTC")}` : null,
                          item.completedAt ? `završeno ${formatDate(item.completedAt, ctx.timezone)}` : null,
                          item.notes,
                        ].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.priority !== "normal" && <Badge tone={PRIORITY_TONE[item.priority]}>{t.priority[item.priority]}</Badge>}
                      <Badge tone={ITEM_TONE[item.status]}>{t.planItemStatus[item.status]}</Badge>
                      <span className="w-28 text-right text-sm font-medium tabular-nums">{item.price != null ? formatMoney(item.price) : "—"}</span>
                    </div>
                  </div>
                  {editable && !closed && (
                    <div className="ml-9 mt-2 flex flex-wrap items-center gap-2">
                      <StatusButtons options={[
                        ...(item.status !== "in_progress" ? [{ label: "U toku", action: statusAction("in_progress"), status: "in_progress" }] : []),
                        ...(item.status !== "postponed" ? [{ label: "Odloži", action: statusAction("postponed"), status: "postponed" }] : []),
                        ...(item.status !== "planned" ? [{ label: "Vrati u planirano", action: statusAction("planned"), status: "planned" }] : []),
                        { label: "Otkaži", action: statusAction("cancelled"), status: "cancelled", danger: true },
                      ]} />
                      <details className="w-full">
                        <summary className="cursor-pointer text-xs font-medium text-teal-700">Izmeni stavku</summary>
                        <div className="mt-3 rounded-lg border border-slate-200 p-4">
                          <PlanItemForm
                            action={updateItemAction.bind(null, id, planId, item.id)}
                            procedures={procOptions}
                            providers={providers}
                            submitLabel="Sačuvaj stavku"
                            initial={{
                              toothNumber: item.toothNumber, surfaces: item.surfaces, procedureId: item.procedureId, description: item.description,
                              price: item.price != null ? item.price.toFixed(2).replace(".", ",") : null, plannedVisits: item.plannedVisits, priority: item.priority,
                              estimatedDate: item.estimatedDate?.toISOString().slice(0, 10) ?? null, providerId: item.providerId, notes: item.notes,
                            }}
                          />
                        </div>
                      </details>
                    </div>
                  )}
                  {editable && item.status === "cancelled" && (
                    <div className="ml-9 mt-2"><StatusButtons options={[{ label: "Vrati u planirano", action: statusAction("planned"), status: "planned" }]} /></div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {editable && (
          <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4">
            <p className="mb-3 text-sm font-medium text-slate-700">Nova stavka</p>
            <PlanItemForm action={addItemAction.bind(null, id, planId)} procedures={procOptions} providers={providers} />
          </div>
        )}
      </Card>
      {plan.status === "active" && hasOpen && (
        <p className="text-sm text-slate-500">Stavka se označava kao završena kada se usluga evidentira u poseti (kartica „Posete”).</p>
      )}

      {canWrite && (
        <Card>
          <CardHeader title="Podaci o planu" />
          <CardBody>
            <PlanMetaForm action={updatePlanAction.bind(null, id, planId)} providers={providers} initial={{ title: plan.title, providerId: plan.providerId, notes: plan.notes, patientNote: plan.patientNote }} submitLabel="Sačuvaj plan" />
          </CardBody>
        </Card>
      )}
    </div>
  );
}

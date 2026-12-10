import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPlan } from "@/server/services/clinical/plans";
import { getPatient } from "@/server/services/patients";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { prisma } from "@/server/db/client";
import { findClinicLogoId } from "@/server/services/site/site-photos";
import { NoPermission } from "@/components/ui/page";
import { PrintButton } from "@/components/print-button";
import { formatDate, todayIn, formatIsoDate } from "@/lib/dates";
import { formatSurfaces, toothName } from "@/lib/dental";
import { formatMoney } from "@/lib/money";
import { t } from "@/i18n";

export const metadata: Metadata = { title: "Plan terapije – verzija za pacijenta" };

/** Plain-language patient version: no internal notes, no cancelled items. */
export default async function PlanPrintPage({ params }: PageProps<"/patients/[id]/plans/[planId]/print">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinical.read")) return <NoPermission />;
  const { id: rawId, planId: rawPlan } = await params;
  const id = uuidParam(rawId);
  const plan = await loadOrNotFound(getPlan(ctx, uuidParam(rawPlan)));
  if (plan.patientId !== id) notFound();
  const { patient } = await getPatient(ctx, id, { audit: false });
  const [tenant, clinicLogoId] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId }, include: { settings: true } }),
    findClinicLogoId(ctx),
  ]);
  const items = plan.items.filter((i) => i.status !== "cancelled");

  return (
    <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:border-0 print:p-0 print:shadow-none">
      <div className="mb-6 flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-4">
          {clinicLogoId && (
            // eslint-disable-next-line @next/next/no-img-element -- private, session-checked route; next/image would proxy it
            <img src={`/clinic-logo/${clinicLogoId}`} alt={`Logo: ${tenant.name}`} className="max-h-14 max-w-40 object-contain" />
          )}
          <div>
            <p className="text-lg font-semibold">{tenant.name}</p>
            <p className="text-sm text-slate-500">{[tenant.settings?.address, tenant.settings?.phone, tenant.settings?.email].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <PrintButton />
      </div>
      <h1 className="text-xl font-semibold">Plan terapije: {plan.title}</h1>
      <p className="mt-1 text-sm text-slate-600">
        Pacijent: <strong>{patient.firstName} {patient.lastName}</strong> · Datum: {formatIsoDate(todayIn(ctx.timezone))}
        {plan.provider && <> · Doktor: {plan.provider.displayName}</>}
      </p>
      {plan.patientNote && <p className="mt-4 whitespace-pre-line rounded-lg bg-slate-50 p-4 text-sm">{plan.patientNote}</p>}
      <table className="mt-6 w-full text-sm">
        <thead className="border-b border-slate-300 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr><th className="py-2">#</th><th className="py-2">Zub</th><th className="py-2">Intervencija</th><th className="py-2">Status</th><th className="py-2 text-right">Cena</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((i, idx) => (
            <tr key={i.id}>
              <td className="py-2 align-top text-slate-500">{idx + 1}</td>
              <td className="py-2 align-top">{i.toothNumber ? <>{i.toothNumber}{i.surfaces.length ? ` ${formatSurfaces(i.surfaces, i.toothNumber)}` : ""}<span className="block text-xs text-slate-500">{toothName(i.toothNumber)}</span></> : "—"}</td>
              <td className="py-2 align-top">{i.description}{i.plannedVisits > 1 && <span className="block text-xs text-slate-500">Potrebno poseta: {i.plannedVisits}</span>}</td>
              <td className="py-2 align-top">{t.planItemStatus[i.status]}</td>
              <td className="py-2 text-right align-top tabular-nums">{i.price != null ? formatMoney(i.price) : "po dogovoru"}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-slate-300 font-semibold">
          <tr><td colSpan={4} className="py-2">Ukupno</td><td className="py-2 text-right tabular-nums">{formatMoney(plan.totals.total)}</td></tr>
          {plan.totals.completed !== "0.00" && <tr className="font-normal text-slate-600"><td colSpan={4} className="py-1">Od toga završeno</td><td className="py-1 text-right tabular-nums">{formatMoney(plan.totals.completed)}</td></tr>}
        </tfoot>
      </table>
      <p className="mt-6 text-xs text-slate-500">
        Plan je informativan i može se menjati u toku lečenja, u dogovoru sa doktorom. Cene važe na dan izdavanja ({formatDate(new Date(), ctx.timezone)}).
        Za pitanja se obratite ordinaciji.
      </p>
    </div>
  );
}

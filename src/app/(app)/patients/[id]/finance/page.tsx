import type { Metadata } from "next";
import { Info } from "lucide-react";
import { Suspense } from "react";
import { PageTour } from "@/components/guide/page-tour";
import { PATIENT_FINANCE_TOUR } from "@/lib/guide/tours";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPatientFinance } from "@/server/services/finance";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, NoPermission } from "@/components/ui/page";
import { t } from "@/i18n";
import { formatDate, todayIn } from "@/lib/dates";
import { formatMoney, fromPara, toPara } from "@/lib/money";
import { formatProtocolLabel } from "@/lib/lab/protocol-number";
import { formatSurfaces } from "@/lib/dental";
import { VoidButton } from "../visits/[visitId]/visit-forms";
import { FiscalNumberButton, PaymentForm } from "./payment-form";
import { recordPaymentAction, setFiscalReceiptAction, voidPaymentAction } from "./actions";
import { UpgradePrompt } from "@/components/plan/upgrade-prompt";

export const metadata: Metadata = { title: "Finansije pacijenta" };

export default async function FinancePage({ params }: PageProps<"/patients/[id]/finance">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "finance.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const f = await loadOrNotFound(getPatientFinance(ctx, id));
  const tz = ctx.timezone;
  const cur = f.currency;
  const balance = toPara(f.totals.balance);
  const canWrite = can(ctx, "finance.write");

  const cards = [
    { label: "Usluge (zaduženje)", value: f.totals.charged, def: "Zbir izvršenih, nestorniranih usluga." },
    { label: "Uplaćeno", value: f.totals.paid, def: "Zbir evidentiranih, nestorniranih uplata." },
    {
      label: balance > BigInt(0) ? "Dugovanje pacijenta" : balance < BigInt(0) ? "Avans / preplata" : "Saldo",
      value: f.totals.balance.replace("-", ""),
      def: "Usluge minus uplate. Interna evidencija — nije fiskalni ni računovodstveni dokument.",
      tone: balance > BigInt(0) ? "text-red-700" : balance < BigInt(0) ? "text-green-700" : "",
    },
    { label: "Planirano (procena)", value: f.totals.planned, def: `Vrednost otvorenih stavki aktivnih planova terapije. Nije dug.${f.totals.unpricedPlanned ? ` ${f.totals.unpricedPlanned} stavki bez cene.` : ""}` },
  ];

  type Row = { date: Date; kind: "charge" | "payment"; id: string; text: string; amount: string; voided: boolean; voidReason: string | null; fiscal?: string | null; needsFiscal?: boolean };
  const rows: Row[] = [
    ...f.treatments.map((tr) => ({
      date: tr.performedAt, kind: "charge" as const, id: tr.id,
      text: `${tr.toothNumber ? `${tr.toothNumber}${tr.surfaces.length ? ` ${formatSurfaces(tr.surfaces, tr.toothNumber)}` : ""} – ` : ""}${tr.description} (${tr.provider.displayName})`,
      amount: tr.price.toFixed(2), voided: !!tr.voidedAt, voidReason: tr.voidReason,
    })),
    ...f.labCharges.map((c) => ({
      date: c.createdAt, kind: "charge" as const, id: c.protocolId,
      text: `Laboratorija – protokol ${formatProtocolLabel(c.number, c.year)}`,
      amount: fromPara(c.amountPara), voided: false, voidReason: null,
    })),
    ...f.payments.map((p) => ({
      date: p.paidAt, kind: "payment" as const, id: p.id,
      text: `Uplata – ${t.paymentMethod[p.method]}${p.note ? ` (${p.note})` : ""}`,
      amount: p.amount.toFixed(2), voided: !!p.voidedAt, voidReason: p.voidReason,
      fiscal: p.fiscalReceiptNo, needsFiscal: p.method === "cash" || p.method === "card",
    })),
  ].sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <div className="space-y-6">
      {ctx.lockedModules.has("finance")
        ? <UpgradePrompt trigger="finance" plan={ctx.plan} dismissible={false} />
        : <Suspense><PageTour ctx={ctx} tour={PATIENT_FINANCE_TOUR} /></Suspense>}
      <section aria-label="Pregled" data-tour="finance-summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
              {c.label}
              <span title={c.def} className="cursor-help text-slate-400"><Info className="size-3.5" aria-hidden /><span className="sr-only">{c.def}</span></span>
            </p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${c.tone ?? ""}`}>{formatMoney(c.value, cur)}</p>
          </Card>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card data-tour="finance-ledger" className="overflow-hidden xl:col-span-2">
          <CardHeader title="Kartica pacijenta" description="Usluge i uplate, najnovije prvo. Stornirane stavke ostaju vidljive." />
          {rows.length === 0 ? (
            <EmptyState title="Nema finansijskih stavki" />
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-2">Datum</th><th className="px-4 py-2">Opis</th><th className="px-4 py-2 text-right">Zaduženje</th><th className="px-4 py-2 text-right">Uplata</th><th className="px-2 py-2" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className={r.voided ? "text-slate-400" : ""}>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums">{formatDate(r.date, tz)}</td>
                    <td className="px-4 py-2">
                      <span className={r.voided ? "line-through" : ""}>{r.text}</span>
                      {r.voided && <span className="block text-xs text-red-700">stornirano: {r.voidReason}</span>}
                      {r.kind === "payment" && !r.voided && (canWrite
                        ? (r.fiscal || r.needsFiscal) && <span className="block"><FiscalNumberButton action={setFiscalReceiptAction.bind(null, id, r.id)} current={r.fiscal ?? null} /></span>
                        : r.fiscal && <span className="block text-xs text-slate-500">Fisk. račun: {r.fiscal}</span>)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{r.kind === "charge" ? formatMoney(r.amount, cur) : ""}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{r.kind === "payment" ? formatMoney(r.amount, cur) : ""}</td>
                    <td className="px-2 py-2 text-right">
                      {canWrite && r.kind === "payment" && !r.voided && <VoidButton action={voidPaymentAction.bind(null, id, r.id)} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">Usluge se storniraju u poseti u kojoj su evidentirane.</p>
        </Card>
        {canWrite && (
          <Card data-tour="finance-payment" className="h-fit">
            <CardHeader title="Nova uplata" />
            <CardBody>
              <PaymentForm action={recordPaymentAction.bind(null, id)} today={todayIn(tz)} suggested={balance > BigInt(0) ? f.totals.balance.replace(".", ",") : undefined} />
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}

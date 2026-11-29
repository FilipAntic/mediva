import type { Metadata } from "next";
import { Receipt } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listExpenses } from "@/server/services/business/expenses";
import { listActiveLocations } from "@/server/services/locations";
import { Card } from "@/components/ui/card";
import { EmptyState, NoPermission } from "@/components/ui/page";
import { formatDate, todayIn } from "@/lib/dates";
import { formatMoney, fromPara, sumPara } from "@/lib/money";
import { t } from "@/i18n";
import { VoidButton } from "../../patients/[id]/visits/[visitId]/visit-forms";
import { PeriodPicker, readPeriod } from "../period";
import { recordExpenseAction, voidExpenseAction } from "./actions";
import { ExpenseForm } from "./expense-form";
import { UpgradePrompt } from "@/components/plan/upgrade-prompt";

export const metadata: Metadata = { title: "Troškovi" };

export default async function ExpensesPage({ searchParams }: PageProps<"/business/expenses">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "expenses.read")) return <NoPermission />;
  const locations = ctx.locationCount > 1 ? await listActiveLocations(ctx) : [];
  const period = readPeriod(await searchParams, ctx.timezone, locations.map((l) => l.id));
  const items = await listExpenses(ctx, { from: period.from, to: period.to, locationId: period.locationId ?? "" });
  const total = fromPara(sumPara(items.filter((e) => !e.voidedAt).map((e) => e.amount)));
  const canWrite = can(ctx, "expenses.write");
  return (
    <div>
      {ctx.lockedModules.has("business") && <UpgradePrompt trigger="business" plan={ctx.plan} className="mb-4" />}
      <PeriodPicker base="/business/expenses" period={period} tz={ctx.timezone} locations={locations} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card className="overflow-x-auto">
          {items.length === 0 ? (
            <EmptyState icon={<Receipt />} title="Nema troškova u periodu" description="Evidentirajte troškove da biste videli rezultat poslovanja." />
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr><th className="px-4 py-2">Datum</th><th className="px-4 py-2">Opis</th><th className="px-4 py-2 text-right">Iznos</th><th className="px-2 py-2" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((e) => (
                  <tr key={e.id} className={e.voidedAt ? "text-slate-400" : ""}>
                    <td className="whitespace-nowrap px-4 py-2 align-top tabular-nums">{formatDate(e.paidOn, "UTC")}</td>
                    <td className="px-4 py-2">
                      <span className={e.voidedAt ? "line-through" : "font-medium text-slate-900"}>{e.description}</span>
                      <span className="block text-xs text-slate-500">
                        {[t.expenseCategory[e.category], e.supplier, e.documentNo && `dok. ${e.documentNo}`, t.paymentMethod[e.method], locations.length > 1 ? (e.location?.name ?? "Cela ordinacija") : null].filter(Boolean).join(" · ")}
                      </span>
                      {e.voidedAt && <span className="block text-xs text-red-700">stornirano: {e.voidReason}</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right align-top tabular-nums">{formatMoney(e.amount, e.currency)}</td>
                    <td className="px-2 py-2 text-right align-top">{canWrite && !e.voidedAt && <VoidButton action={voidExpenseAction.bind(null, e.id)} />}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 font-medium">
                <tr><td className="px-4 py-2" colSpan={2}>Ukupno (bez storniranih)</td><td className="px-4 py-2 text-right tabular-nums">{formatMoney(total)}</td><td /></tr>
              </tfoot>
            </table>
          )}
        </Card>
        {canWrite && (
          <Card className="h-fit p-5">
            <h2 className="mb-4 text-base font-semibold">Novi trošak</h2>
            <ExpenseForm action={recordExpenseAction} today={todayIn(ctx.timezone)} locations={locations} defaultLocationId="" />
          </Card>
        )}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getBusinessReport } from "@/server/services/business/reports";
import { listActiveLocations } from "@/server/services/locations";
import { NoPermission } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { formatMoney, toPara } from "@/lib/money";
import { addDays, formatDate, formatIsoDate } from "@/lib/dates";
import { t } from "@/i18n";
import { PeriodPicker, readPeriod } from "./period";
import { UpgradePrompt } from "@/components/plan/upgrade-prompt";

export const metadata: Metadata = { title: "Poslovni izveštaj" };

/** Horizontal bar list (amounts as decimal strings). */
function Bars({ items, empty = "Nema podataka u periodu." }: { items: { key?: string; label: string; amount: string; sub?: string }[]; empty?: string }) {
  if (items.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;
  const max = Math.max(...items.map((i) => Number(i.amount)), 1);
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.key ?? i.label} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="truncate text-slate-700">{i.label}{i.sub && <span className="text-slate-400"> · {i.sub}</span>}</span>
            <span className="shrink-0 tabular-nums font-medium text-slate-900">{formatMoney(i.amount)}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-teal-600" style={{ width: `${(Number(i.amount) / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

function Metric({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "neg" | "pos" }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${tone === "neg" ? "text-red-700" : "text-slate-900"}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

export default async function BusinessReportPage({ searchParams }: PageProps<"/business">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "reports.read")) {
    return ctx.lockedModules.has("business") ? <UpgradePrompt trigger="business" plan={ctx.plan} dismissible={false} /> : <NoPermission />;
  }
  const locations = ctx.locationCount > 1 ? await listActiveLocations(ctx) : [];
  const period = readPeriod(await searchParams, ctx.timezone, locations.map((l) => l.id));
  const r = await getBusinessReport(ctx, { from: period.from, to: period.to, locationId: period.locationId ?? "" });
  const exportQs = new URLSearchParams({ from: period.from, to: period.to, ...(period.locationId ? { location: period.locationId } : {}) });
  const result = toPara(r.totals.result);
  // One bar per calendar day of the period (days without payments are empty), so bars stay proportional.
  const dayAmounts = new Map(r.byDay.map((d) => [d.date, Number(d.amount)]));
  const days: { date: string; amount: number }[] = [];
  for (let d = period.from; d <= period.to && days.length < 370; d = addDays(d, 1)) days.push({ date: d, amount: dayAmounts.get(d) ?? 0 });
  const maxDay = Math.max(...days.map((d) => d.amount), 1);

  return (
    <div className="space-y-6">
      <PeriodPicker base="/business" period={period} tz={ctx.timezone} locations={locations} />
      <p className="-mt-3 text-sm text-slate-600">
        Period: <span className="font-medium">{formatIsoDate(period.from)} – {formatIsoDate(period.to)}</span>
        {period.locationId && <> · {locations.find((l) => l.id === period.locationId)?.name}</>}
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Metric label="Naplaćeno" value={formatMoney(r.totals.collected)} hint={`${r.totals.payments} uplata`} />
        <Metric label="Izvršene usluge" value={formatMoney(r.totals.invoiced)} hint={`${r.totals.treatments} usluga (fakturisano)`} />
        <Metric label="Troškovi" value={formatMoney(r.totals.expenses)} hint={can(ctx, "expenses.read") ? undefined : "bez prava pregleda detalja"} />
        <Metric label="Rezultat" value={formatMoney(r.totals.result)} hint="naplaćeno − troškovi" tone={result < BigInt(0) ? "neg" : "pos"} />
        <Metric label="Potraživanja" value={formatMoney(r.totals.receivable)} hint={`${r.totals.debtors} pacijenata · stanje danas`} />
      </div>

      {r.missingFiscal.count > 0 && (
        <Alert tone="warning" title={`${r.missingFiscal.count} uplata gotovinom/karticom bez broja fiskalnog računa (${formatMoney(r.missingFiscal.amount)})`}>
          Za stomatološke usluge izdaje se fiskalni račun. Upišite broj sa računa (kasa/ESIR) u finansijama pacijenta, ili proverite da li je račun izdat.
          <ul className="mt-2 space-y-0.5">
            {r.missingFiscal.items.slice(0, 8).map((p) => (
              <li key={p.id}>
                <Link href={`/patients/${p.patientId}/finance`} className="underline">{p.patient ?? "Pacijent"}</Link>{" "}
                · {formatDate(p.paidAt, ctx.timezone)} · {t.paymentMethod[p.method]} · {formatMoney(p.amount)}
              </li>
            ))}
            {r.missingFiscal.count > 8 && <li>… i još {r.missingFiscal.count - 8}</li>}
          </ul>
        </Alert>
      )}

      <Card>
        <CardHeader title="Naplata po danima" />
        <CardBody>
          {r.byDay.length === 0 ? <p className="text-sm text-slate-500">Nema uplata u periodu.</p> : (
            <div className="flex h-32 items-end gap-px border-b border-slate-200" role="img" aria-label="Naplata po danima">
              {days.map((d) => (
                <div key={d.date} className="group relative flex-1" title={`${formatIsoDate(d.date)}: ${formatMoney(d.amount.toFixed(2))}`}>
                  <div className="rounded-t-sm bg-teal-600/80 group-hover:bg-teal-700" style={{ height: d.amount ? `${Math.max(3, (d.amount / maxDay) * 128)}px` : "0px" }} />
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Naplata po načinu plaćanja" /><CardBody><Bars items={r.byMethod.map((m) => ({ label: t.paymentMethod[m.key], amount: m.amount }))} /></CardBody></Card>
        <Card><CardHeader title="Izvršene usluge po doktoru" /><CardBody><Bars items={r.byProvider} /></CardBody></Card>
        <Card><CardHeader title="Najvrednije usluge" description="Top 10 po vrednosti" /><CardBody><Bars items={r.byProcedure.map((p) => ({ key: p.key, label: p.label, amount: p.amount, sub: `${p.count}×` }))} /></CardBody></Card>
        <Card><CardHeader title="Troškovi po kategoriji" /><CardBody><Bars items={r.byCategory.map((c) => ({ label: t.expenseCategory[c.key], amount: c.amount }))} empty="Nema evidentiranih troškova u periodu." /></CardBody></Card>
        {r.byLocation.length > 1 && <Card><CardHeader title="Naplata po lokaciji" /><CardBody><Bars items={r.byLocation} /></CardBody></Card>}
        <Card>
          <CardHeader title="Potraživanja po starosti" description="Prema datumu poslednje usluge pacijenta (stanje danas)" />
          <CardBody>
            <Bars items={[
              { label: "do 30 dana", amount: r.aging.d30 },
              { label: "31–90 dana", amount: r.aging.d90 },
              { label: "preko 90 dana", amount: r.aging.older },
            ].filter((a) => Number(a.amount) > 0)} empty="Nema dugovanja." />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Izvoz za knjigovođu" description="CSV (otvara se u Excelu): uplate i troškovi za izabrani period." />
        <CardBody className="flex flex-wrap gap-2">
          <a href={`/business/export?kind=payments&${exportQs}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium shadow-sm hover:bg-slate-50"><Download className="size-4" aria-hidden /> Uplate (CSV)</a>
          {can(ctx, "expenses.read") && <a href={`/business/export?kind=expenses&${exportQs}`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium shadow-sm hover:bg-slate-50"><Download className="size-4" aria-hidden /> Troškovi (CSV)</a>}
        </CardBody>
      </Card>
      <p className="text-xs text-slate-500">
        Naplaćeno = evidentirane uplate (bez storniranih). Izvršene usluge = vrednost usluga u periodu, bez obzira na naplatu.
        Rezultat je gotovinski pregled, nije knjigovodstveni bilans.
      </p>
    </div>
  );
}

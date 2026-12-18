import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { sp } from "@/server/page-helpers";
import { getLabOverview } from "@/server/services/lab/overview";
import { getOnboardingChecklist } from "@/server/services/subscription";
import { ONBOARDING_CHECKLIST_KEY } from "@/server/services/guide";
import { OnboardingChecklist } from "@/components/plan/onboarding-checklist";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { GroupedBarChart, HorizontalBars, Legend, SERIES_COLORS } from "@/components/lab/charts";
import { filterChip } from "@/components/lab/filter-styles";
import { formatMoney, fromPara } from "@/lib/money";
import { todayIn } from "@/lib/dates";
import { markGuideItemSeenAction } from "../../guide-actions";

export const metadata: Metadata = { title: "Pregled" };

const YEARS_SHOWN = 3;
const rsd = (para: number) => formatMoney(fromPara(BigInt(Math.round(para))));
const count = (n: number) => n.toLocaleString("sr-RS");

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{value}</p>
      {note && <p className="mt-1 text-sm text-slate-500">{note}</p>}
    </Card>
  );
}

export default async function LabOverviewPage({ searchParams }: PageProps<"/lab/overview">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read")) return <NoPermission />;
  const currentYear = Number(todayIn(ctx.timezone).slice(0, 4));
  const params = await searchParams;
  const year = Number(sp(params.year) ?? currentYear) || currentYear;
  const [o, checklist] = await Promise.all([getLabOverview(ctx, year), getOnboardingChecklist(ctx)]);
  const monthLabels = o.months.map((m) => m.label);
  const countSeries = o.locations.map((l) => ({ name: l, values: o.months.map((m) => m.countByLocation[l]) }));
  const valueSeries = o.locations.map((l) => ({ name: l, values: o.months.map((m) => Number(m.valueByLocation[l])) }));

  return (
    <div className="space-y-5">
      <PageHeader title="Pregled" description={`Analize u ${o.year}. godini, po mesecima, laboratorijama i vrstama. Bez uklonjenih analiza i storniranih protokola.`} />
      {checklist && (
        <OnboardingChecklist
          steps={checklist}
          welcomeTitle={sp(params.welcome) === "1" ? "Laboratorija je spremna. Sledeći koraci:" : null}
          hideAction={markGuideItemSeenAction.bind(null, ONBOARDING_CHECKLIST_KEY)}
        />
      )}
      <nav aria-label="Godina" className="flex flex-wrap gap-2">
        {Array.from({ length: YEARS_SHOWN }, (_, i) => currentYear - i).map((y) => (
          <Link key={y} href={`/lab/overview?year=${y}`} aria-current={y === o.year ? "page" : undefined} className={`${filterChip(y === o.year)} inline-flex items-center`}>{y}</Link>
        ))}
      </nav>

      <section aria-label="Ukratko" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label={`Analiza u ${o.year}.`} value={count(o.totalCount)} note={o.thisMonth ? `ovog meseca ${count(o.thisMonth.count)}` : undefined} />
        {o.showValues && <Tile label="Vrednost analiza" value={rsd(Number(o.totalValue))} note={o.thisMonth ? `ovog meseca ${rsd(Number(o.thisMonth.value))}` : "po cenama analiza, ne uplate"} />}
        <Tile label="U radu" value={count(o.pendingCount)} note="rezultat nije završen" />
        <Tile label="Udeo pozitivnih" value={o.positiveRate === null ? "—" : `${o.positiveRate.toLocaleString("sr-RS")}%`} note="od završenih rezultata" />
      </section>

      <Card>
        <CardHeader title={`Broj analiza po mesecu${o.locations.length > 1 ? ", po laboratoriji" : ""}`} actions={<Legend names={o.locations} />} />
        <CardBody>
          <GroupedBarChart categories={monthLabels} series={countSeries} format={count} label={`Broj analiza po mesecu u ${o.year}.`} />
        </CardBody>
      </Card>

      {o.showValues && (
        <Card>
          <CardHeader title={`Vrednost analiza po mesecu${o.locations.length > 1 ? ", po laboratoriji" : ""}`} description="Po cenama analiza u trenutku prijema (ne uplate)." actions={<Legend names={o.locations} />} />
          <CardBody>
            <GroupedBarChart categories={monthLabels} series={valueSeries} format={(para) => rsd(para).replace(",00", "")} label={`Vrednost analiza po mesecu u ${o.year}.`} />
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader title="Po laboratoriji" />
          <CardBody>
            <ul className="space-y-4">
              {o.byLocation.map((l) => (
                <li key={l.name} className="flex items-start gap-3">
                  <span className="mt-1.5 size-3 shrink-0 rounded-sm" style={{ background: SERIES_COLORS[o.locations.indexOf(l.name) % SERIES_COLORS.length] }} aria-hidden />
                  <span>
                    <span className="block text-base font-semibold text-slate-900">{l.name}</span>
                    <span className="block text-sm text-slate-600">{count(l.count)} analiza{o.showValues ? ` · ${rsd(Number(l.value))}` : ""}</span>
                  </span>
                </li>
              ))}
              {o.byLocation.length === 0 && <li className="text-sm text-slate-500">Nema analiza u ovoj godini.</li>}
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Po vrsti analize" />
          <CardBody>
            {o.byType.length === 0 ? <p className="text-sm text-slate-500">Nema analiza u ovoj godini.</p> : (
              <HorizontalBars rows={o.byType.map((t) => ({ name: t.name, value: t.count, note: o.showValues ? rsd(Number(t.value)) : undefined }))} format={count} />
            )}
          </CardBody>
        </Card>
      </div>

      <details className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">Tabela po mesecima</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="py-2 pr-3">Mesec</th>
                {o.locations.map((l) => <th key={l} scope="col" className="py-2 pr-3 text-right">{l}</th>)}
                {o.showValues && o.locations.map((l) => <th key={`v-${l}`} scope="col" className="py-2 pr-3 text-right">{l} (RSD)</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {o.months.map((m) => (
                <tr key={m.label}>
                  <td className="py-1.5 pr-3">{m.label}</td>
                  {o.locations.map((l) => <td key={l} className="py-1.5 pr-3 text-right tabular-nums">{count(m.countByLocation[l])}</td>)}
                  {o.showValues && o.locations.map((l) => <td key={`v-${l}`} className="py-1.5 pr-3 text-right tabular-nums">{rsd(Number(m.valueByLocation[l]))}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

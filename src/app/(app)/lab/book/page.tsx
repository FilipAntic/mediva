import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can, type TenantContext } from "@/server/auth/context";
import { sp } from "@/server/page-helpers";
import { AppError } from "@/server/errors";
import { countLabAnalysesByType, getAnalysesByPatient, getProtocolBook } from "@/server/services/lab/book";
import { listActiveLocations } from "@/server/services/locations";
import { Alert } from "@/components/ui/alert";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { PrintButton } from "@/components/print-button";
import { formatMoney } from "@/lib/money";
import { formatNumberRanges } from "@/lib/lab/protocol-book";
import { formatProtocolNumber } from "@/lib/lab/protocol-number";
import { addDays, formatDateTime, formatIsoDate, isIsoDate, startOfIsoWeek, startOfMonth, todayIn } from "@/lib/dates";
import { ReportFilters, type ReportOption } from "./filters";

export const metadata: Metadata = { title: "Izveštaji" };

const REPORTS: readonly ReportOption[] = [
  { key: "book", label: "Knjiga protokola", description: "Dnevni izveštaj: svi protokoli po redu, i stornirani." },
  { key: "patients", label: "Analize po pacijentima", description: "Za period: pacijenti, protokoli, analize i direktive." },
  { key: "counts", label: "Broj analiza po vrsti", description: "Koliko je urađeno od svake analize." },
];
type ReportKey = "book" | "patients" | "counts";

interface Period {
  from: string;
  to: string;
  location: string;
}

function periodLabel(p: Period) {
  return p.from === p.to ? formatIsoDate(p.from, "long") : `${formatIsoDate(p.from)} – ${formatIsoDate(p.to)}`;
}

/** Title block that is printed with the report: what, for which period and lab, and when it was made. */
function ReportHeading({ ctx, title, period, locationName, actions }: {
  ctx: TenantContext; title: string; period: Period; locationName: string; actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
      <div>
        <p className="text-sm text-slate-500">{ctx.tenantName} · {locationName}</p>
        <h2 className="mt-0.5 text-xl font-semibold text-slate-900">{title}</h2>
        <p className="mt-1 text-base text-slate-700">{periodLabel(period)}</p>
        <p className="mt-1 text-xs text-slate-500">Generisano: {formatDateTime(new Date(), ctx.timezone)}</p>
      </div>
      <div className="flex gap-2 print:hidden">{actions}<PrintButton /></div>
    </div>
  );
}

async function BookReport({ ctx, period, locationName }: { ctx: TenantContext; period: Period; locationName: string }) {
  const book = await getProtocolBook(ctx, period);
  const exportHref = `/lab/book/export?${new URLSearchParams({ from: period.from, to: period.to, location: period.location }).toString()}`;
  return (
    <>
      <ReportHeading
        ctx={ctx} title="Knjiga protokola" period={period} locationName={locationName}
        actions={<a href={exportHref} className="inline-flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium shadow-sm hover:bg-slate-50"><Download className="size-4" aria-hidden />Excel (CSV)</a>}
      />
      <div className="space-y-2 px-6 pt-4">
        {book.sequences.map((s) => (
          <p key={`${s.locationName}-${s.year}`} className={`rounded-lg px-3 py-2 text-sm ${s.gaps.length ? "bg-red-50 text-red-800" : "bg-teal-50 text-teal-900"}`}>
            {s.locationName} {s.year}: protokoli {formatProtocolNumber(s.first)}–{formatProtocolNumber(s.last)}, ukupno {s.count}{s.cancelled ? `, stornirano ${s.cancelled}` : ""}.{" "}
            {s.gaps.length ? `Nedostaju brojevi: ${formatNumberRanges(s.gaps, formatProtocolNumber)}.` : "Niz je neprekidan."}
          </p>
        ))}
        {book.truncated && <Alert tone="error">Prikazano je prvih 5000 protokola. Suzite period.</Alert>}
      </div>
      <div className="overflow-x-auto p-6 pt-4">
        <table className="w-full text-sm">
          <thead className="border-b-2 border-slate-300 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="py-2 pr-3">Br. protokola</th>
              <th scope="col" className="py-2 pr-3">Datum</th>
              <th scope="col" className="py-2 pr-3">Ime i prezime</th>
              <th scope="col" className="py-2 pr-3">Rođen(a)</th>
              <th scope="col" className="py-2 pr-3">Pol</th>
              <th scope="col" className="py-2 pr-3">Ko šalje</th>
              <th scope="col" className="py-2 pr-3">Analiza</th>
              <th scope="col" className="py-2 pr-3">Rezultat</th>
              {book.total !== null && <th scope="col" className="py-2 text-right">Cena</th>}
            </tr>
          </thead>
          <tbody>
            {book.rows.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-slate-500">Nema protokola u izabranom periodu.</td></tr>}
            {book.rows.map((r) => (r.analyses.length ? r.analyses : [null]).map((a, i) => (
              <tr key={`${r.id}-${i}`} className={`break-inside-avoid ${i === 0 ? "border-t border-slate-200" : ""} ${r.cancelled ? "bg-red-50 text-red-800" : ""}`}>
                <td className="py-1.5 pr-3 font-semibold tabular-nums">{i === 0 && <Link href={`/lab/${r.id}`} className="hover:underline">{r.number}</Link>}</td>
                <td className="py-1.5 pr-3 tabular-nums">{i === 0 ? r.date : ""}</td>
                <td className="py-1.5 pr-3">{i === 0 ? r.patient : ""}</td>
                <td className="py-1.5 pr-3 tabular-nums">{i === 0 ? r.dateOfBirth : ""}</td>
                <td className="py-1.5 pr-3">{i === 0 ? r.sex : ""}</td>
                <td className="py-1.5 pr-3">{i === 0 ? r.referredBy : ""}</td>
                <td className="py-1.5 pr-3">{a?.name}</td>
                <td className="py-1.5 pr-3">{r.cancelled ? (i === 0 ? `STORNIRAN${r.cancelReason ? `: ${r.cancelReason}` : ""}` : "") : a?.result}</td>
                {book.total !== null && <td className="py-1.5 text-right tabular-nums">{a?.price ? formatMoney(a.price) : ""}</td>}
              </tr>
            )))}
          </tbody>
          {book.total !== null && (
            <tfoot>
              <tr className="border-t-2 border-slate-300 font-semibold">
                <td colSpan={8} className="py-2">Ukupno (bez storniranih)</td>
                <td className="py-2 text-right tabular-nums">{formatMoney(book.total)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}

async function PatientsReport({ ctx, period, locationName }: { ctx: TenantContext; period: Period; locationName: string }) {
  const { patients, truncated } = await getAnalysesByPatient(ctx, period);
  return (
    <>
      <ReportHeading ctx={ctx} title="Analize po pacijentima" period={period} locationName={locationName} />
      {truncated && <div className="px-6 pt-4"><Alert tone="error">Prikazano je prvih 5000 protokola. Suzite period.</Alert></div>}
      <div className="overflow-x-auto p-6">
        <table className="w-full text-sm">
          <thead className="border-b-2 border-slate-300 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="py-2 pr-3">Evid. broj</th>
              <th scope="col" className="py-2 pr-3">Ime i prezime</th>
              <th scope="col" className="py-2 pr-3">Rođen(a)</th>
              <th scope="col" className="py-2 pr-3">Pol</th>
              <th scope="col" className="py-2 pr-3">Br. protokola</th>
              <th scope="col" className="py-2">Analiza i direktiva</th>
            </tr>
          </thead>
          <tbody>
            {patients.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-500">Nema analiza u izabranom periodu.</td></tr>}
            {patients.map((p) => p.protocols.map((protocol, pi) => (
              <tr key={`${p.patientNumber}-${protocol.number}-${pi}`} className={`break-inside-avoid align-top ${pi === 0 ? "border-t border-slate-200" : ""}`}>
                <td className="py-2 pr-3 tabular-nums">{pi === 0 ? p.patientNumber : ""}</td>
                <td className="py-2 pr-3 font-medium">{pi === 0 ? p.patient : ""}</td>
                <td className="py-2 pr-3 tabular-nums">{pi === 0 ? p.dateOfBirth : ""}</td>
                <td className="py-2 pr-3">{pi === 0 ? p.sex : ""}</td>
                <td className="py-2 pr-3 tabular-nums">{protocol.number}<span className="block text-xs text-slate-500">{protocol.date}</span></td>
                <td className="py-2">
                  <ul className="space-y-1">
                    {protocol.analyses.map((a, ai) => (
                      <li key={ai}>
                        <span className="font-semibold">{a.name}</span>
                        <span className="block whitespace-pre-line text-slate-600">{a.directive ?? "—"}</span>
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
    </>
  );
}

async function CountsReport({ ctx, period, locationName }: { ctx: TenantContext; period: Period; locationName: string }) {
  const counts = await countLabAnalysesByType(ctx, period);
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const showAmounts = counts.some((c) => c.amount !== null);
  return (
    <>
      <ReportHeading ctx={ctx} title="Broj analiza po vrsti" period={period} locationName={locationName} />
      <div className="p-6">
        <table className="w-full max-w-3xl text-sm">
          <thead className="border-b-2 border-slate-300 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="py-2 pr-3">Naziv analize</th>
              <th scope="col" className="py-2 pr-3 text-right">Broj</th>
              {showAmounts && <th scope="col" className="py-2 text-right">Iznos</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {counts.length === 0 && <tr><td colSpan={3} className="py-8 text-center text-slate-500">Nema analiza u izabranom periodu.</td></tr>}
            {counts.map((c) => (
              <tr key={c.name}>
                <td className="py-2 pr-3">{c.name}</td>
                <td className="py-2 pr-3 text-right font-semibold tabular-nums">{c.count}</td>
                {showAmounts && <td className="py-2 text-right tabular-nums text-slate-600">{c.amount ? formatMoney(c.amount) : ""}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-300 font-semibold">
              <td className="py-2 pr-3">Ukupno</td>
              <td className="py-2 pr-3 text-right tabular-nums">{total}</td>
              {showAmounts && <td />}
            </tr>
          </tfoot>
        </table>
        <p className="mt-3 text-xs text-slate-500">Analize koje nisu uklonjene, u protokolima koji nisu stornirani.</p>
      </div>
    </>
  );
}

export default async function LabReportsPage({ searchParams }: PageProps<"/lab/book">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read") || !can(ctx, "patients.read")) return <NoPermission />;
  const params = await searchParams;
  const today = todayIn(ctx.timezone);
  const report = (REPORTS.find((r) => r.key === sp(params.report))?.key ?? "book") as ReportKey;
  const period: Period = {
    from: isIsoDate(sp(params.from) ?? "") ? sp(params.from)! : today,
    to: isIsoDate(sp(params.to) ?? "") ? sp(params.to)! : today,
    location: sp(params.location) ?? "all",
  };
  const locations = await listActiveLocations(ctx);
  const locationName = locations.find((l) => l.id === period.location)?.name ?? "Sve lokacije";
  const yesterday = addDays(today, -1);
  const presets = [
    { label: "Danas", from: today, to: today },
    { label: "Juče", from: yesterday, to: yesterday },
    { label: "Ova nedelja", from: startOfIsoWeek(today), to: today },
    { label: "Ovaj mesec", from: startOfMonth(today), to: today },
    { label: "Prošli mesec", from: startOfMonth(addDays(startOfMonth(today), -1)), to: addDays(startOfMonth(today), -1) },
  ];
  const Report = report === "patients" ? PatientsReport : report === "counts" ? CountsReport : BookReport;

  let body: React.ReactNode;
  try {
    body = await Report({ ctx, period, locationName });
  } catch (e) {
    if (e instanceof AppError && e.code === "VALIDATION") body = <div className="p-6"><Alert tone="error">Proverite period: početak mora biti pre kraja.</Alert></div>;
    else throw e;
  }

  return (
    <div className="space-y-5">
      <div className="print:hidden"><PageHeader title="Izveštaji" description="Izaberite izveštaj i period. Svaki izveštaj se štampa posebno." /></div>
      <ReportFilters
        reports={[...REPORTS]} report={report} from={period.from} to={period.to} location={period.location}
        locations={locations.map((l) => ({ id: l.id, name: l.name }))} presets={presets}
      />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">{body}</section>
    </div>
  );
}

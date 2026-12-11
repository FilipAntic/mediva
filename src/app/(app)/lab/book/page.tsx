import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { sp } from "@/server/page-helpers";
import { AppError } from "@/server/errors";
import { countLabAnalysesByType, getProtocolBook } from "@/server/services/lab/book";
import { listActiveLocations } from "@/server/services/locations";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { PrintButton } from "@/components/print-button";
import { inputBase } from "@/components/form";
import { formatMoney } from "@/lib/money";
import { formatNumberRanges } from "@/lib/lab/protocol-book";
import { formatProtocolNumber } from "@/lib/lab/protocol-number";
import { isIsoDate, todayIn } from "@/lib/dates";

export const metadata: Metadata = { title: "Knjiga protokola" };

export default async function ProtocolBookPage({ searchParams }: PageProps<"/lab/book">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read") || !can(ctx, "patients.read")) return <NoPermission />;
  const params = await searchParams;
  const today = todayIn(ctx.timezone);
  const from = isIsoDate(sp(params.from) ?? "") ? sp(params.from)! : today;
  const to = isIsoDate(sp(params.to) ?? "") ? sp(params.to)! : today;
  const location = sp(params.location) ?? "all";
  const query = { from, to, location };
  let book: Awaited<ReturnType<typeof getProtocolBook>>;
  let counts: Awaited<ReturnType<typeof countLabAnalysesByType>>;
  try {
    [book, counts] = await Promise.all([getProtocolBook(ctx, query), countLabAnalysesByType(ctx, query)]);
  } catch (e) {
    if (e instanceof AppError && e.code === "VALIDATION") return <Alert tone="error">Proverite period: početak mora biti pre kraja.</Alert>;
    throw e;
  }
  const locations = await listActiveLocations(ctx);
  const exportHref = `/lab/book/export?${new URLSearchParams(query).toString()}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Knjiga protokola"
        description="Svi protokoli po redu, i stornirani. Za inspekciju i arhivu."
        actions={
          <div className="flex gap-2 print:hidden">
            <a href={exportHref} className="inline-flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium shadow-sm hover:bg-slate-50"><Download className="size-4" aria-hidden />Excel (CSV)</a>
            <PrintButton />
          </div>
        }
      />
      <form className="flex flex-wrap items-end gap-3 print:hidden">
        <label className="text-xs font-medium text-slate-600">Od<input type="date" name="from" defaultValue={from} className={`${inputBase} mt-1 w-40`} /></label>
        <label className="text-xs font-medium text-slate-600">Do<input type="date" name="to" defaultValue={to} className={`${inputBase} mt-1 w-40`} /></label>
        <label className="text-xs font-medium text-slate-600">
          Laboratorija
          <select name="location" defaultValue={location} className={`${inputBase} mt-1 w-44`}>
            <option value="all">Sve lokacije</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <button type="submit" className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium shadow-sm hover:bg-slate-50">Prikaži</button>
      </form>

      {book.sequences.map((s) => (
        <Alert key={`${s.locationName}-${s.year}`} tone={s.gaps.length ? "error" : "success"}>
          {s.locationName} {s.year}: protokoli {formatProtocolNumber(s.first)}–{formatProtocolNumber(s.last)}, ukupno {s.count}{s.cancelled ? `, stornirano ${s.cancelled}` : ""}.{" "}
          {s.gaps.length ? `Nedostaju brojevi: ${formatNumberRanges(s.gaps, formatProtocolNumber)}.` : "Niz je neprekidan."}
        </Alert>
      ))}
      {book.truncated && <Alert tone="error">Prikazano je prvih 5000 protokola. Suzite period.</Alert>}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-3 py-2">Br. protokola</th>
                <th scope="col" className="px-3 py-2">Datum</th>
                <th scope="col" className="px-3 py-2">Ime i prezime</th>
                <th scope="col" className="px-3 py-2">Rođen(a)</th>
                <th scope="col" className="px-3 py-2">Pol</th>
                <th scope="col" className="px-3 py-2">Ko šalje</th>
                <th scope="col" className="px-3 py-2">Analiza</th>
                <th scope="col" className="px-3 py-2">Rezultat</th>
                {book.total !== null && <th scope="col" className="px-3 py-2 text-right">Cena</th>}
              </tr>
            </thead>
            <tbody>
              {book.rows.length === 0 && (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-500">Nema protokola u izabranom periodu.</td></tr>
              )}
              {book.rows.map((r) => (r.analyses.length ? r.analyses : [null]).map((a, i) => (
                <tr key={`${r.id}-${i}`} className={`${i === 0 ? "border-t border-slate-200" : ""} ${r.cancelled ? "bg-red-50 text-red-800" : ""}`}>
                  <td className="px-3 py-1.5 font-semibold tabular-nums">
                    {i === 0 && <Link href={`/lab/${r.id}`} className="hover:underline">{r.number}</Link>}
                  </td>
                  <td className="px-3 py-1.5 tabular-nums">{i === 0 ? r.date : ""}</td>
                  <td className="px-3 py-1.5">{i === 0 ? r.patient : ""}</td>
                  <td className="px-3 py-1.5 tabular-nums">{i === 0 ? r.dateOfBirth : ""}</td>
                  <td className="px-3 py-1.5">{i === 0 ? r.sex : ""}</td>
                  <td className="px-3 py-1.5">{i === 0 ? r.referredBy : ""}</td>
                  <td className="px-3 py-1.5">{a?.name}</td>
                  <td className="px-3 py-1.5">{r.cancelled ? (i === 0 ? `STORNIRAN${r.cancelReason ? `: ${r.cancelReason}` : ""}` : "") : a?.result}</td>
                  {book.total !== null && <td className="px-3 py-1.5 text-right tabular-nums">{a?.price ? formatMoney(a.price) : ""}</td>}
                </tr>
              )))}
            </tbody>
            {book.total !== null && (
              <tfoot>
                <tr className="border-t-2 border-slate-300 font-semibold">
                  <td colSpan={8} className="px-3 py-2">Ukupno (bez storniranih)</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatMoney(book.total)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Broj analiza po vrsti" description="Analize koje nisu uklonjene, u protokolima koji nisu stornirani." />
        <CardBody>
          {counts.length === 0 ? <p className="text-sm text-slate-500">Nema analiza u periodu.</p> : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {counts.map((c) => (
                  <tr key={c.name}>
                    <td className="py-1.5">{c.name}</td>
                    <td className="py-1.5 text-right font-semibold tabular-nums">{c.count}</td>
                    {c.amount !== null && <td className="w-32 py-1.5 text-right tabular-nums text-slate-600">{formatMoney(c.amount)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { FlaskConical, Plus, Search } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { sp } from "@/server/page-helpers";
import { listLabProtocols } from "@/server/services/lab/queries";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { EmptyState, NoPermission, PageHeader } from "@/components/ui/page";
import { inputBase } from "@/components/form";
import { PROTOCOL_STATUS, fullName } from "@/components/lab/labels";
import { formatProtocolNumber } from "@/lib/lab/protocol-number";
import { formatIsoDate, formatTime } from "@/lib/dates";
import { formatMoney, fromPara } from "@/lib/money";

export const metadata: Metadata = { title: "Protokoli" };

export default async function LabProtocolsPage({ searchParams }: PageProps<"/lab">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read")) return <NoPermission />;
  const params = await searchParams;
  const { date, q, status, items, billing } = await listLabProtocols(ctx, {
    date: sp(params.date), q: sp(params.q), status: sp(params.status), location: sp(params.location),
  });
  const allLocations = sp(params.location) === "all";

  return (
    <>
      <PageHeader
        title="Protokoli"
        description={q ? `Pretraga „${q}”: ${items.length}` : `${formatIsoDate(date, "long")}: ${items.length} protokola`}
        actions={can(ctx, "lab.write") && <LinkButton href="/lab/new"><Plus aria-hidden />Novi protokol</LinkButton>}
      />
      <form className="mb-4 flex flex-wrap items-end gap-3" role="search">
        <label className="text-xs font-medium text-slate-600">
          Dan
          <input type="date" name="date" defaultValue={date} className={`${inputBase} mt-1 w-40`} />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Status
          <select name="status" defaultValue={status ?? ""} className={`${inputBase} mt-1 w-36`}>
            <option value="">Svi</option>
            {Object.entries(PROTOCOL_STATUS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
          </select>
        </label>
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input type="search" name="q" defaultValue={q} aria-label="Pretraga" placeholder="Broj protokola ili ime" className={`${inputBase} pl-9`} />
        </div>
        {ctx.locationCount > 1 && (
          <label className="flex items-center gap-2 pb-2 text-sm text-slate-600">
            <input type="checkbox" name="location" value="all" defaultChecked={allLocations} className="size-4 rounded border-slate-300" />
            Sve lokacije
          </label>
        )}
        <button type="submit" className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium shadow-sm hover:bg-slate-50">Prikaži</button>
      </form>

      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon={<FlaskConical className="size-6" aria-hidden />} title="Nema protokola" description={q ? "Nijedan protokol ne odgovara pretrazi." : "Za izabrani dan nema protokola."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Br. protokola</th>
                  <th scope="col" className="px-4 py-3">Vreme</th>
                  <th scope="col" className="px-4 py-3">Pacijent</th>
                  <th scope="col" className="px-4 py-3">Analize</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  {billing && <th scope="col" className="px-4 py-3">Naplata</th>}
                  {allLocations && <th scope="col" className="px-4 py-3">Lokacija</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => {
                  const done = p.analyses.filter((a) => a.doneAt).length;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        <Link href={`/lab/${p.id}`} className="text-teal-700 hover:underline">{formatProtocolNumber(p.number)}</Link>
                        <span className="ml-1 text-xs font-normal text-slate-400">/{p.year}</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-500">{formatTime(p.createdAt, ctx.timezone)}</td>
                      <td className="px-4 py-3">
                        <Link href={`/patients/${p.patient.id}`} className="font-medium text-slate-900 hover:underline">{fullName(p.patient)}</Link>
                        <span className="block text-xs text-slate-500">karton {p.patient.patientNumber}</span>
                      </td>
                      <td className="max-w-md px-4 py-3 text-slate-700">
                        <span className="line-clamp-2">{p.analyses.map((a) => a.testType.name).join(", ") || "—"}</span>
                        {p.status === "open" && p.analyses.length > 0 && <span className="text-xs text-slate-500">{done} od {p.analyses.length} gotovo</span>}
                      </td>
                      <td className="px-4 py-3"><Badge tone={PROTOCOL_STATUS[p.status].tone}>{PROTOCOL_STATUS[p.status].label}</Badge></td>
                      {billing && (
                        <td className="px-4 py-3 tabular-nums">
                          {(billing.get(p.id)?.duePara ?? BigInt(0)) > BigInt(0)
                            ? <span className="font-medium text-amber-800">duguje {formatMoney(fromPara(billing.get(p.id)!.duePara))}</span>
                            : <span className="text-teal-700">plaćeno</span>}
                        </td>
                      )}
                      {allLocations && <td className="px-4 py-3 text-slate-600">{p.location.name}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

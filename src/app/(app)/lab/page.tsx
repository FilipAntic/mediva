import type { Metadata } from "next";
import Link from "next/link";
import { FlaskConical, Plus } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { sp } from "@/server/page-helpers";
import { listLabProtocols } from "@/server/services/lab/queries";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { EmptyState, NoPermission, PageHeader } from "@/components/ui/page";
import { PROTOCOL_STATUS, fullName } from "@/components/lab/labels";
import { formatProtocolNumber } from "@/lib/lab/protocol-number";
import { addDays, formatIsoDate, formatTime, todayIn } from "@/lib/dates";
import { ProtocolFilters } from "./filters";
import { formatMoney, fromPara } from "@/lib/money";
import { countWithoutPrice, PRICE_NOT_SET } from "@/lib/lab/test-price";

export const metadata: Metadata = { title: "Protokoli" };

export default async function LabProtocolsPage({ searchParams }: PageProps<"/lab">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read")) return <NoPermission />;
  const params = await searchParams;
  const { date, q, status, items, billing, elsewhereCount } = await listLabProtocols(ctx, {
    date: sp(params.date), q: sp(params.q), status: sp(params.status), location: sp(params.location),
  });
  const allLocations = sp(params.location) === "all";
  const today = todayIn(ctx.timezone);

  return (
    <>
      <PageHeader
        title="Protokoli"
        description={q ? `Pretraga „${q}”: ${items.length}` : `${formatIsoDate(date, "long")}: ${items.length} protokola`}
        actions={can(ctx, "lab.write") && <LinkButton href="/lab/new"><Plus aria-hidden />Novi protokol</LinkButton>}
      />
      {/* The key resets the fields when a link (not the form itself) changes the filters. */}
      <ProtocolFilters
        key={[date, q, status, allLocations].join("|")}
        date={date} q={q} status={status ?? ""} allLocations={allLocations} showLocation={ctx.locationCount > 1}
        statuses={Object.entries(PROTOCOL_STATUS).map(([value, s]) => ({ value, label: s.label }))}
        days={[{ label: "Danas", date: today }, { label: "Juče", date: addDays(today, -1) }]}
      />

      <Card className="overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon={<FlaskConical className="size-6" aria-hidden />} title="Nema protokola"
            description={elsewhereCount > 0 ? `Na ovoj lokaciji nema protokola. Na drugim lokacijama: ${elsewhereCount}.` : q ? "Nijedan protokol ne odgovara pretrazi." : "Za izabrani dan nema protokola."}
            action={elsewhereCount > 0 && <LinkButton variant="secondary" href={`/lab?${new URLSearchParams({ date, q, status: status ?? "", location: "all" })}`}>Prikaži sve lokacije</LinkButton>}
          />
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
                        <span className="block text-xs text-slate-500">karton {p.patient.patientNumber}{p.isPregnant && <span className="ml-1.5 rounded-full bg-violet-50 px-1.5 font-medium text-violet-700 ring-1 ring-violet-200">trudnica</span>}</span>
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
                            : p.status !== "cancelled" && countWithoutPrice(p.analyses) > 0
                              ? <span className="text-amber-800">{PRICE_NOT_SET}</span>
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

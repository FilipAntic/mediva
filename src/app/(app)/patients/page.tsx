import type { Metadata } from "next";
import Link from "next/link";
import { Search, UserPlus, Users } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listPatients } from "@/server/services/patients";
import { sp } from "@/server/page-helpers";
import { Card } from "@/components/ui/card";
import { EmptyState, NoPermission, PageHeader } from "@/components/ui/page";
import { LinkButton } from "@/components/ui/button";
import { inputBase } from "@/components/form";
import { ageInYears, formatDate, formatDateTime, todayIn } from "@/lib/dates";
import { getUsage } from "@/server/services/usage";
import { Badge } from "@/components/ui/badge";
import { missingBasics } from "@/lib/quick-patient";

export const metadata: Metadata = { title: "Pacijenti" };

export default async function PatientsPage({ searchParams }: PageProps<"/patients">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "patients.read")) return <NoPermission />;
  const params = await searchParams;
  const q = sp(params.q) ?? "";
  const archived = sp(params.archived) === "1";
  const page = Number(sp(params.page) ?? 1) || 1;
  const result = await listPatients(ctx, { q, page, archived: archived ? "1" : undefined });
  const today = todayIn(ctx.timezone);

  const pageHref = (p: number) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (archived) s.set("archived", "1");
    if (p > 1) s.set("page", String(p));
    const str = s.toString();
    return `/patients${str ? `?${str}` : ""}`;
  };

  const patientLimit = ctx.limits.patients;
  const activePatients = patientLimit ? (await getUsage(ctx.tenantId)).patients : 0;
  const nearLimit = !!patientLimit && activePatients >= Math.floor(patientLimit * 0.8);

  return (
    <>
      <PageHeader
        title="Pacijenti"
        description={`${result.total} ${archived ? "arhiviranih" : "aktivnih"} pacijenata${q ? ` za pretragu „${q}”` : ""}`}
        actions={can(ctx, "patients.write") && <LinkButton href="/patients/new"><UserPlus aria-hidden />Novi pacijent</LinkButton>}
      />
      {nearLimit && (
        <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200">
          Aktivnih pacijenata: <strong className="text-slate-900">{activePatients} od {patientLimit}</strong> u vašem paketu.{" "}
          {activePatients >= patientLimit ? "Postojeći kartoni ostaju dostupni; za nove pacijente " : "Kada dostignete ograničenje, za nove pacijente "}
          <Link href="/settings/plan?trigger=patients" className="font-medium text-teal-700 hover:underline">pogledajte pakete</Link> ili arhivirajte pacijente koji više ne dolaze.
        </p>
      )}

      <form className="mb-4 flex flex-wrap items-center gap-3" role="search">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            aria-label="Pretraga"
            placeholder="Ime, prezime, telefon, broj kartona ili JMBG"
            className={`${inputBase} pl-9`}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" name="archived" value="1" defaultChecked={archived} className="size-4 rounded border-slate-300" />
          Arhivirani
        </label>
        <button type="submit" className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium shadow-sm hover:bg-slate-50">
          Pretraži
        </button>
      </form>

      <Card className="overflow-hidden">
        {result.items.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title={q ? "Nema rezultata" : archived ? "Nema arhiviranih pacijenata" : "Još nema pacijenata"}
            description={q ? "Pokušajte sa drugim imenom, brojem telefona ili brojem kartona." : "Unesite prvog pacijenta da biste počeli sa zakazivanjem."}
            action={!q && !archived && can(ctx, "patients.write") ? <LinkButton href="/patients/new" size="sm">Novi pacijent</LinkButton> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Br.</th>
                  <th scope="col" className="px-4 py-3">Pacijent</th>
                  <th scope="col" className="px-4 py-3">Datum rođenja</th>
                  <th scope="col" className="px-4 py-3">Telefon</th>
                  {can(ctx, "appointments.read") && <th scope="col" className="px-4 py-3">Sledeći termin</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.items.map((p) => (
                  <tr key={p.id} className="group relative cursor-pointer hover:bg-slate-50 has-[a:focus-visible]:bg-teal-50 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-teal-600">
                    <td className="px-4 py-3 tabular-nums text-slate-500">{p.patientNumber}</td>
                    <td className="px-4 py-3">
                      <Link href={`/patients/${p.id}`} className="font-medium text-slate-900 group-hover:text-teal-700 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
                        {p.lastName} {p.firstName}
                      </Link>
                      {missingBasics(p).length > 0 && <Badge tone="amber" className="ml-2">Nepotpun karton</Badge>}
                      {p.city && <span className="block text-xs text-slate-500">{p.city}</span>}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {p.dateOfBirth ? `${formatDate(p.dateOfBirth, "UTC")} (${ageInYears(p.dateOfBirth, today)} god.)` : "—"}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{p.phone ?? "—"}</td>
                    {can(ctx, "appointments.read") && (
                      <td className="px-4 py-3 tabular-nums text-slate-600">{p.nextAppointmentAt ? formatDateTime(p.nextAppointmentAt, ctx.timezone) : "—"}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {result.pageCount > 1 && (
        <nav aria-label="Stranice" className="mt-4 flex items-center justify-between text-sm">
          <span className="text-slate-500">Strana {result.page} od {result.pageCount}</span>
          <div className="flex gap-2">
            {result.page > 1 && <LinkButton href={pageHref(result.page - 1)} variant="secondary" size="sm">Prethodna</LinkButton>}
            {result.page < result.pageCount && <LinkButton href={pageHref(result.page + 1)} variant="secondary" size="sm">Sledeća</LinkButton>}
          </div>
        </nav>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { loadOrNotFound, sp, uuidParam } from "@/server/page-helpers";
import { getPatient, listPatients } from "@/server/services/patients";
import { getLabCatalog } from "@/server/services/lab/catalog";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { inputBase } from "@/components/form";
import { fullName } from "@/components/lab/labels";
import { formatDate } from "@/lib/dates";
import { NewProtocolForm } from "./form";

export const metadata: Metadata = { title: "Novi protokol" };

export default async function NewLabProtocolPage({ searchParams }: PageProps<"/lab/new">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.write") || !can(ctx, "patients.read")) return <NoPermission />;
  const params = await searchParams;
  const rawPatientId = sp(params.patientId);
  const patientId = rawPatientId ? uuidParam(rawPatientId) : undefined;
  const q = sp(params.q) ?? "";

  if (!patientId) {
    const found = q ? await listPatients(ctx, { q }) : null;
    return (
      <div className="max-w-3xl">
        <Link href="/lab" className="text-sm text-slate-500 hover:text-slate-900">← Protokoli</Link>
        <PageHeader title="Novi protokol" description="Prvo izaberite pacijenta." />
        <Card>
          <CardBody className="space-y-4">
            <form className="flex gap-2" role="search">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input type="search" name="q" defaultValue={q} autoFocus aria-label="Pacijent" placeholder="Ime, prezime, JMBG, telefon ili broj kartona" className={`${inputBase} pl-9`} />
              </div>
              <button type="submit" className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium shadow-sm hover:bg-slate-50">Traži</button>
            </form>
            {found && (
              <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
                {found.items.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">Nema pacijenta za „{q}”.</li>}
                {found.items.map((p) => (
                  <li key={p.id}>
                    <Link href={`/lab/new?patientId=${p.id}`} className="flex items-center justify-between px-4 py-3 text-sm hover:bg-slate-50">
                      <span className="font-medium text-slate-900">{fullName(p)}</span>
                      <span className="text-slate-500">karton {p.patientNumber}{p.dateOfBirth ? ` · ${formatDate(p.dateOfBirth, "UTC")}` : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {can(ctx, "patients.write") && (
              <p className="text-sm text-slate-600">Nov pacijent? <Link href="/patients/new" className="font-medium text-teal-700 hover:underline">Dodajte ga</Link>, pa otvorite protokol iz njegovog kartona.</p>
            )}
          </CardBody>
        </Card>
      </div>
    );
  }

  const [{ patient }, catalog] = await Promise.all([loadOrNotFound(getPatient(ctx, patientId)), getLabCatalog(ctx)]);
  const testTypes = catalog.testTypes
    .filter((t) => t.active)
    .map((t) => ({ id: t.id, name: t.name, groupName: t.groupName, price: t.price?.toString() ?? null }));

  return (
    <div className="max-w-4xl">
      <Link href="/lab" className="text-sm text-slate-500 hover:text-slate-900">← Protokoli</Link>
      <PageHeader title="Novi protokol" description="Broj protokola se dodeljuje sam u trenutku čuvanja." />
      <Card className="mb-4">
        <CardHeader title={fullName(patient)} description={`Karton ${patient.patientNumber}${patient.dateOfBirth ? ` · rođen(a) ${formatDate(patient.dateOfBirth, "UTC")}` : ""}`} />
      </Card>
      <NewProtocolForm patientId={patient.id} testTypes={testTypes} />
    </div>
  );
}

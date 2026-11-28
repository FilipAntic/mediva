import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPatient } from "@/server/services/patients";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { PatientForm } from "../../patient-form";
import { updatePatientAction } from "../../actions";

export const metadata: Metadata = { title: "Izmena pacijenta" };

export default async function EditPatientPage({ params }: PageProps<"/patients/[id]/edit">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "patients.write")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const { patient } = await loadOrNotFound(getPatient(ctx, id));
  return (
    <div className="max-w-3xl">
      <PageHeader
        title={`Izmena: ${patient.firstName} ${patient.lastName}`}
        back={<Link href={`/patients/${id}`} className="text-sm text-slate-500 hover:text-slate-800">← Nazad na karton</Link>}
      />
      <PatientForm
        action={updatePatientAction.bind(null, id)}
        mode="edit"
        cancelHref={`/patients/${id}`}
        initial={{ ...patient, dateOfBirth: patient.dateOfBirth?.toISOString().slice(0, 10) ?? null }}
      />
    </div>
  );
}

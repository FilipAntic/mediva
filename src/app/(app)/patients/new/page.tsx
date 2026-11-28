import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { PatientForm } from "../patient-form";
import { createPatientAction } from "../actions";

export const metadata: Metadata = { title: "Novi pacijent" };

export default async function NewPatientPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "patients.write")) return <NoPermission />;
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Novi pacijent"
        back={<Link href="/patients" className="text-sm text-slate-500 hover:text-slate-800">← Pacijenti</Link>}
      />
      <PatientForm action={createPatientAction} mode="create" cancelHref="/patients" />
    </div>
  );
}

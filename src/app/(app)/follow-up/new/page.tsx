import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPatient } from "@/server/services/patients";
import { loadOrNotFound, sp, uuidParam } from "@/server/page-helpers";
import { tenantDb } from "@/server/db/tenant-db";
import { Card, CardBody } from "@/components/ui/card";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { todayIn } from "@/lib/dates";
import { ManualTaskForm } from "./form";
import { createTaskAction } from "../actions";

export const metadata: Metadata = { title: "Novi zadatak praćenja" };

export default async function NewTaskPage({ searchParams }: PageProps<"/follow-up/new">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "followup.manage")) return <NoPermission />;
  const patientParam = sp((await searchParams).patientId);
  if (!patientParam) {
    return <PageHeader title="Novi zadatak praćenja" description="Otvorite karton pacijenta i izaberite „Dodaj zadatak praćenja”." />;
  }
  const patientId = uuidParam(patientParam);
  const { patient } = await loadOrNotFound(getPatient(ctx, patientId, { audit: false }));
  const staff = (await tenantDb(ctx.tenantId).membership.findMany({ where: { status: "active" }, include: { user: { select: { fullName: true } } } }))
    .map((m) => ({ id: m.id, name: m.user.fullName }));
  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Novi zadatak praćenja"
        description={`${patient.firstName} ${patient.lastName}`}
        back={<Link href={`/patients/${patientId}`} className="text-sm text-slate-500 hover:text-slate-800">← Karton pacijenta</Link>}
      />
      <Card><CardBody><ManualTaskForm action={createTaskAction} patientId={patientId} staff={staff} today={todayIn(ctx.timezone)} /></CardBody></Card>
    </div>
  );
}

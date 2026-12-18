import Link from "next/link";
import { AlertTriangle, CalendarPlus, Pencil } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPatient } from "@/server/services/patients";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { tenantDb } from "@/server/db/tenant-db";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SubNav } from "@/components/shell/sub-nav";
import { t } from "@/i18n";
import { ageInYears, todayIn } from "@/lib/dates";
import { BASIC_FIELD_LABELS, missingBasics } from "@/lib/quick-patient";
import { StartVisitButton } from "./start-visit-button";
import { startVisitAction } from "./visits/actions";

/**
 * Patient record shell: header, allergy warning and tabs. Opening a patient record is audited once
 * here (patient.viewed / patient.medical_viewed); tab pages do not audit again.
 */
export default async function PatientLayout({ children, params }: LayoutProps<"/patients/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "patients.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const { patient, medicalProfile } = await loadOrNotFound(getPatient(ctx, id));
  const today = todayIn(ctx.timezone);
  const base = `/patients/${id}`;
  const missing = missingBasics(patient);
  const missingText = missing.map((f) => BASIC_FIELD_LABELS[f]).join(", ");

  const tabs = [{ href: base, label: "Pregled", exact: true }];
  if (can(ctx, "clinical.read")) {
    tabs.push({ href: `${base}/chart`, label: "Zubni status", exact: false });
    tabs.push({ href: `${base}/plans`, label: "Plan terapije", exact: false });
    tabs.push({ href: `${base}/visits`, label: "Posete", exact: false });
  }
  if (can(ctx, "documents.read")) tabs.push({ href: `${base}/documents`, label: "Dokumenti", exact: false });
  if (can(ctx, "finance.read")) tabs.push({ href: `${base}/finance`, label: "Finansije", exact: false });

  let providers: { id: string; displayName: string }[] = [];
  let ownProviderId: string | null = null;
  if (can(ctx, "clinical.write") && !patient.archivedAt) {
    const db = tenantDb(ctx.tenantId);
    const rows = await db.provider.findMany({ where: { active: true }, select: { id: true, displayName: true, membershipId: true }, orderBy: { displayName: "asc" } });
    providers = rows.map(({ id, displayName }) => ({ id, displayName }));
    ownProviderId = rows.find((p) => p.membershipId === ctx.membershipId)?.id ?? null;
  }

  return (
    <>
      <div className="print:hidden">
      <PageHeader
        back={<Link href="/patients" className="text-sm text-slate-500 hover:text-slate-800 print:hidden">← Pacijenti</Link>}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {patient.firstName} {patient.lastName}
            {patient.archivedAt && <Badge tone="neutral">Arhiviran</Badge>}
            {!patient.archivedAt && missing.length > 0 && (
              <span className="flex items-center gap-2 text-sm font-normal">
                <Badge tone="amber" title={`Nedostaje: ${missingText}`}>Nepotpun karton</Badge>
                {can(ctx, "patients.write") && (
                  <Link href={`${base}/edit`} className="text-teal-700 hover:underline">Dopuni podatke ({missingText})</Link>
                )}
              </span>
            )}
          </span>
        }
        description={[
          `Karton br. ${patient.patientNumber}`,
          patient.dateOfBirth ? `${ageInYears(patient.dateOfBirth, today)} god.` : null,
          patient.sex !== "unknown" ? t.sex[patient.sex] : null,
        ].filter(Boolean).join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {can(ctx, "patients.write") && (
              <LinkButton href={`${base}/edit`} variant="secondary"><Pencil aria-hidden />Izmeni</LinkButton>
            )}
            {ctx.vertical !== "laboratory" && can(ctx, "appointments.write") && !patient.archivedAt && (
              <LinkButton href={`/appointments/new?patientId=${id}`} data-tour="patient-appointment" variant="secondary"><CalendarPlus aria-hidden />Zakaži termin</LinkButton>
            )}
            {can(ctx, "clinical.write") && !patient.archivedAt && (
              <div data-tour="patient-visit"><StartVisitButton action={startVisitAction.bind(null, id)} providers={providers} ownProviderId={ownProviderId} /></div>
            )}
          </div>
        }
      />
      {medicalProfile?.allergies && (
        <div role="alert" className="mb-4 flex gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 print:hidden">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p><span className="font-semibold">Alergije:</span> {medicalProfile.allergies}</p>
        </div>
      )}
      {tabs.length > 1 && <div data-tour="patient-tabs"><SubNav items={tabs} label="Karton pacijenta" /></div>}
      </div>
      {children}
    </>
  );
}

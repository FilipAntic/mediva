import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarPlus, Pencil } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPatient, getPatientAppointments } from "@/server/services/patients";
import { loadOrNotFound, sp, uuidParam } from "@/server/page-helpers";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DefinitionList, EmptyState, NoPermission, PageHeader } from "@/components/ui/page";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/scheduling/status-badge";
import { t } from "@/i18n";
import { ageInYears, formatDate, formatDateTime, formatTime, todayIn } from "@/lib/dates";
import { CONSENT_TYPES } from "@/lib/validation";
import { ArchiveButton, ConsentToggle, FlashMessage, MedicalForm } from "./patient-widgets";
import { recordConsentAction, setArchivedAction, updateMedicalAction } from "../actions";

export const metadata: Metadata = { title: "Pacijent" };

export default async function PatientDetailPage({ params, searchParams }: PageProps<"/patients/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "patients.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const query = await searchParams;
  const { patient, consents, medicalProfile } = await loadOrNotFound(getPatient(ctx, id));
  const appointments = can(ctx, "appointments.read") ? await getPatientAppointments(ctx, id) : null;
  const today = todayIn(ctx.timezone);
  const tz = ctx.timezone;
  const now = new Date();
  const upcoming = appointments?.filter((a) => a.startsAt >= now && !["cancelled", "no_show", "completed"].includes(a.status)).reverse() ?? [];
  const past = appointments?.filter((a) => !upcoming.includes(a)) ?? [];

  const flash = sp(query.created) ? "Pacijent je sačuvan." : sp(query.updated) ? "Izmene su sačuvane." : null;

  return (
    <>
      <PageHeader
        back={<Link href="/patients" className="text-sm text-slate-500 hover:text-slate-800">← Pacijenti</Link>}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {patient.firstName} {patient.lastName}
            {patient.archivedAt && <Badge tone="neutral">Arhiviran</Badge>}
          </span>
        }
        description={[
          `Karton br. ${patient.patientNumber}`,
          patient.dateOfBirth ? `${ageInYears(patient.dateOfBirth, today)} god.` : null,
          patient.sex !== "unknown" ? t.sex[patient.sex] : null,
        ].filter(Boolean).join(" · ")}
        actions={
          <>
            {can(ctx, "patients.write") && (
              <LinkButton href={`/patients/${id}/edit`} variant="secondary"><Pencil aria-hidden />Izmeni</LinkButton>
            )}
            {can(ctx, "appointments.write") && !patient.archivedAt && (
              <LinkButton href={`/appointments/new?patientId=${id}`}><CalendarPlus aria-hidden />Zakaži termin</LinkButton>
            )}
          </>
        }
      />
      {flash && <FlashMessage message={flash} />}

      {medicalProfile?.allergies && (
        <div role="alert" className="mb-4 flex gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p><span className="font-semibold">Alergije:</span> {medicalProfile.allergies}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title="Lični i kontakt podaci" />
            <CardBody>
              <DefinitionList
                items={[
                  { label: "Datum rođenja", value: patient.dateOfBirth ? formatDate(patient.dateOfBirth, "UTC") : null },
                  { label: "JMBG", value: patient.nationalId },
                  { label: "Telefon", value: patient.phone ? <a href={`tel:${patient.phone}`} className="text-teal-700 hover:underline">{patient.phone}</a> : null },
                  { label: "E-mail", value: patient.email ? <a href={`mailto:${patient.email}`} className="text-teal-700 hover:underline">{patient.email}</a> : null },
                  { label: "Adresa", value: [patient.address, patient.city].filter(Boolean).join(", ") || null },
                  { label: "Unet", value: formatDate(patient.createdAt, tz) },
                ]}
              />
              {patient.adminNote && (
                <div className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <span className="font-medium">Napomena:</span> {patient.adminNote}
                </div>
              )}
            </CardBody>
          </Card>

          {medicalProfile ? (
            <Card>
              <CardHeader
                title="Anamneza"
                description={medicalProfile.updatedAt ? `Poslednja izmena: ${formatDateTime(medicalProfile.updatedAt, tz)}` : "Anamneza još nije uneta."}
              />
              <CardBody>
                {can(ctx, "patients.medical.write") ? (
                  <MedicalForm action={updateMedicalAction.bind(null, id)} initial={medicalProfile} />
                ) : (
                  <DefinitionList
                    items={[
                      { label: "Alergije", value: medicalProfile.allergies },
                      { label: "Hronične bolesti", value: medicalProfile.chronicConditions },
                      { label: "Terapija", value: medicalProfile.medications },
                      { label: "Napomene", value: medicalProfile.medicalNotes },
                    ]}
                  />
                )}
              </CardBody>
            </Card>
          ) : null}

          {appointments && (
            <Card>
              <CardHeader title="Termini" description={`${upcoming.length} predstojećih · ${past.length} ranijih`} />
              {appointments.length === 0 ? (
                <EmptyState title="Nema termina" description="Pacijent još nema zakazanih termina." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {[...upcoming, ...past].map((a) => (
                    <li key={a.id}>
                      <Link href={`/appointments/${a.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-slate-50">
                        <span className="w-36 shrink-0 text-sm tabular-nums text-slate-900">
                          {formatDate(a.startsAt, tz)} <span className="text-slate-500">{formatTime(a.startsAt, tz)}</span>
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-600">
                          {[a.appointmentType?.name, a.provider.displayName].filter(Boolean).join(" · ")}
                        </span>
                        <StatusBadge status={a.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Saglasnosti za komunikaciju" description="Istorija promena se čuva." />
            <ul className="divide-y divide-slate-100">
              {CONSENT_TYPES.map((type) => {
                const c = consents[type];
                const granted = c?.granted ?? false;
                return (
                  <li key={type} className="flex items-start justify-between gap-3 px-5 py-3">
                    <div className="text-sm">
                      <p className="text-slate-800">{t.consent[type]}</p>
                      <p className="text-xs text-slate-500">
                        {granted ? "Data" : c ? "Povučena" : "Nije evidentirana"}
                        {c ? ` · ${formatDate(c.recordedAt, tz)}` : ""}
                      </p>
                    </div>
                    {can(ctx, "patients.write") && <ConsentToggle action={recordConsentAction.bind(null, id)} type={type} granted={granted} />}
                  </li>
                );
              })}
            </ul>
          </Card>

          {can(ctx, "patients.write") && (
            <Card>
              <CardHeader title="Arhiviranje" description="Arhivirani pacijenti se ne prikazuju u listi. Podaci se ne brišu." />
              <CardBody className="flex justify-end">
                <ArchiveButton action={setArchivedAction.bind(null, id, !patient.archivedAt)} archived={!!patient.archivedAt} />
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageTour } from "@/components/guide/page-tour";
import { PATIENT_RECORD_TOUR } from "@/lib/guide/tours";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPatient, getPatientAppointments } from "@/server/services/patients";
import { loadOrNotFound, sp, uuidParam } from "@/server/page-helpers";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DefinitionList, EmptyState, NoPermission } from "@/components/ui/page";
import { StatusBadge } from "@/components/scheduling/status-badge";
import { t } from "@/i18n";
import { formatDate, formatDateTime, formatTime } from "@/lib/dates";
import { CONSENT_TYPES } from "@/lib/validation";
import { ArchiveButton, ConsentToggle, FlashMessage, MedicalForm } from "./patient-widgets";
import { recordConsentAction, setArchivedAction, updateMedicalAction } from "../actions";
import { openTasksForPatient } from "@/server/services/followup/tasks";
import { LinkButton } from "@/components/ui/button";
import { t as tt } from "@/i18n";
import { Badge } from "@/components/ui/badge";
import { listPatientLabProtocols } from "@/server/services/lab/queries";
import { PROTOCOL_STATUS } from "@/components/lab/labels";
import { formatProtocolLabel } from "@/lib/lab/protocol-number";

export const metadata: Metadata = { title: "Pacijent" };

export default async function PatientDetailPage({ params, searchParams }: PageProps<"/patients/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "patients.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const query = await searchParams;
  const { patient, consents, medicalProfile } = await loadOrNotFound(getPatient(ctx, id, { audit: false }));
  const isLab = ctx.vertical === "laboratory";
  const appointments = !isLab && can(ctx, "appointments.read") ? await getPatientAppointments(ctx, id) : null;
  const labProtocols = can(ctx, "lab.read") ? await listPatientLabProtocols(ctx, id) : null;
  const followUps = await openTasksForPatient(ctx, id);
  const tz = ctx.timezone;
  const now = new Date();
  const upcoming = appointments?.filter((a) => a.startsAt >= now && !["cancelled", "no_show", "completed"].includes(a.status)).reverse() ?? [];
  const past = appointments?.filter((a) => !upcoming.includes(a)) ?? [];

  const flash = sp(query.created) ? "Pacijent je sačuvan." : sp(query.updated) ? "Izmene su sačuvane." : null;

  return (
    <>
      <Suspense><PageTour ctx={ctx} tour={PATIENT_RECORD_TOUR} /></Suspense>
      {flash && <FlashMessage message={flash} />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {labProtocols && (
            <Card>
              <CardHeader
                title="Protokoli"
                description={`${labProtocols.length} ukupno`}
                actions={can(ctx, "lab.write") && !patient.archivedAt ? <LinkButton href={`/lab/new?patientId=${id}`} size="sm">Novi protokol</LinkButton> : undefined}
              />
              {labProtocols.length === 0 ? (
                <EmptyState title="Nema protokola" description="Pacijent još nema laboratorijskih protokola." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {labProtocols.map((p) => (
                    <li key={p.id}>
                      <Link href={`/lab/${p.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm hover:bg-slate-50">
                        <span className="font-semibold tabular-nums text-teal-700">{formatProtocolLabel(p.number, p.year)}</span>
                        <span className="text-slate-500">{formatDate(p.createdAt, tz)} · {p.location.name}</span>
                        <span className="min-w-0 flex-1 truncate text-slate-700">{p.analyses.map((a) => a.testType.name).join(", ")}</span>
                        <Badge tone={PROTOCOL_STATUS[p.status].tone}>{PROTOCOL_STATUS[p.status].label}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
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
          {can(ctx, "followup.read") && (
            <Card>
              <CardHeader
                title="Praćenje"
                description={followUps.length ? `${followUps.length} otvorenih zadataka` : "Nema otvorenih zadataka"}
                actions={can(ctx, "followup.manage") && !patient.archivedAt ? <LinkButton href={`/follow-up/new?patientId=${id}`} variant="secondary" size="sm">Dodaj zadatak praćenja</LinkButton> : undefined}
              />
              {followUps.length > 0 && (
                <ul className="divide-y divide-slate-100">
                  {followUps.map((f) => (
                    <li key={f.id} className="relative px-5 py-2.5 text-sm hover:bg-slate-50">
                      <Link href={`/follow-up/${f.id}`} className="font-medium text-slate-900 after:absolute after:inset-0 after:content-['']">{tt.followUpKind[f.kind]}</Link>
                      <span className="block text-xs text-slate-500">{f.reason} · rok {formatDate(f.dueDate, "UTC")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          <Card data-tour="patient-consents">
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

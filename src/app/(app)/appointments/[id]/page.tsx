import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getAppointment, getSchedulingOptions } from "@/server/services/scheduling/appointments";
import { EDITABLE_STATUSES, STATUS_TRANSITIONS, durationMinutes } from "@/server/services/scheduling/rules";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DefinitionList, NoPermission, PageHeader } from "@/components/ui/page";
import { StatusBadge } from "@/components/scheduling/status-badge";
import { formatDateTime, formatIsoDate, formatTime, todayIn, utcToZoned } from "@/lib/dates";
import { AppointmentForm } from "../appointment-form";
import { changeStatusAction, updateAppointmentAction } from "../actions";
import { StatusActions } from "./status-actions";
import { StartVisitButton } from "../../patients/[id]/start-visit-button";
import { startVisitAction } from "../../patients/[id]/visits/actions";
import { tenantDb } from "@/server/db/tenant-db";
import { LinkButton } from "@/components/ui/button";
import { getAppointmentReminder } from "@/server/services/appointment-reminders";
import { describeReminder } from "@/lib/reminders/appointment-reminder";

export const metadata: Metadata = { title: "Termin" };

export default async function AppointmentPage({ params }: PageProps<"/appointments/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "appointments.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const a = await loadOrNotFound(getAppointment(ctx, id));
  const tz = ctx.timezone;
  const start = utcToZoned(a.startsAt, tz);
  const isFuture = start.date > todayIn(tz);
  const canWrite = can(ctx, "appointments.write");
  const editable = canWrite && EDITABLE_STATUSES.includes(a.status);
  const opts = editable || canWrite ? await getSchedulingOptions(ctx) : null;
  const transitions = canWrite ? [...STATUS_TRANSITIONS[a.status]] : [];
  const visit = can(ctx, "clinical.read")
    ? await tenantDb(ctx.tenantId).visit.findUnique({ where: { tenantId_appointmentId: { tenantId: ctx.tenantId, appointmentId: id } }, select: { id: true } })
    : null;
  const canStartVisit = can(ctx, "clinical.write") && !visit && !["cancelled", "no_show"].includes(a.status);
  const reminder = ctx.modules.has("whatsapp_reminders") ? { row: await getAppointmentReminder(ctx, a) } : null;
  const futureLocked = isFuture ? transitions.filter((s) => ["arrived", "in_progress", "completed", "no_show"].includes(s)) : [];

  return (
    <div className="max-w-4xl">
      <PageHeader
        back={<Link href={`/calendar?view=day&date=${start.date}`} className="text-sm text-slate-500 hover:text-slate-800">← Kalendar ({formatIsoDate(start.date)})</Link>}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {a.patient.firstName} {a.patient.lastName}
            <StatusBadge status={a.status} />
          </span>
        }
        description={`${formatIsoDate(start.date, "long")} · ${formatTime(a.startsAt, tz)}–${formatTime(a.endsAt, tz)}`}
      />

      <div className="space-y-6">
        <Card>
          <CardHeader
            title="Detalji termina"
            actions={
              <div className="flex flex-wrap items-center gap-3">
                {can(ctx, "patients.read") && (
                  <Link href={`/patients/${a.patient.id}`} className="text-sm font-medium text-teal-700 hover:underline">Karton pacijenta →</Link>
                )}
                {visit && <LinkButton href={`/patients/${a.patient.id}/visits/${visit.id}`} size="sm">Otvori posetu</LinkButton>}
                {canStartVisit && (
                  <StartVisitButton action={startVisitAction.bind(null, a.patient.id)} providers={[]} ownProviderId={null} appointmentId={id} label="Započni posetu" />
                )}
              </div>
            }
          />
          <CardBody className="space-y-5">
            <DefinitionList
              items={[
                { label: "Pacijent", value: `${a.patient.firstName} ${a.patient.lastName} (br. ${a.patient.patientNumber})` },
                { label: "Telefon", value: a.patient.phone },
                { label: "Doktor", value: a.provider.displayName },
                { label: "Vrsta", value: a.appointmentType?.name },
                ...(ctx.locationCount > 1 ? [{ label: "Lokacija", value: a.location.name }] : []),
                { label: "Stolica / prostorija", value: a.resource?.name },
                { label: "Trajanje", value: `${durationMinutes({ start: a.startsAt, end: a.endsAt })} min` },
                { label: "Napomena", value: a.notes },
                ...(a.status === "cancelled" ? [{ label: "Razlog otkazivanja", value: a.cancelReason }] : []),
                ...(reminder ? [{ label: "WhatsApp podsetnik", value: describeReminder(reminder.row, a.startsAt > new Date()) }] : []),
                { label: "Zakazano", value: formatDateTime(a.createdAt, tz) },
                ...(a.statusChangedAt ? [{ label: "Poslednja promena statusa", value: formatDateTime(a.statusChangedAt, tz) }] : []),
              ]}
            />
            {transitions.length > 0 && opts && (
              <div className="border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Promena statusa</p>
                <StatusActions
                  action={changeStatusAction.bind(null, id)}
                  transitions={transitions}
                  futureLocked={futureLocked}
                  allowDoubleBooking={opts.settings.allowDoubleBooking}
                />
              </div>
            )}
          </CardBody>
        </Card>

        {editable && opts && (
          <section aria-labelledby="edit-heading" className="space-y-3">
            <h2 id="edit-heading" className="text-lg font-semibold">Izmena termina</h2>
            <AppointmentForm
              action={updateAppointmentAction.bind(null, id)}
              mode="edit"
              appointmentId={id}
              cancelHref={`/calendar?view=day&date=${start.date}`}
              providers={opts.providers.map((p) => ({ id: p.id, name: p.displayName, active: p.active }))}
              resources={opts.resources.map((r) => ({ id: r.id, name: r.name, active: r.active, locationId: r.locationId }))}
          locations={opts.locations.map((l) => ({ id: l.id, name: l.name, active: l.active }))}
              types={opts.types.map((t) => ({ id: t.id, name: t.name, active: t.active, defaultDurationMin: t.defaultDurationMin }))}
              allowDoubleBooking={opts.settings.allowDoubleBooking}
              initial={{
                patient: { id: a.patient.id, label: `${a.patient.firstName} ${a.patient.lastName}`, sub: `br. ${a.patient.patientNumber}` },
                providerId: a.providerId,
                resourceId: a.resourceId ?? "",
                locationId: a.locationId,
                appointmentTypeId: a.appointmentTypeId ?? "",
                date: start.date,
                startTime: start.time,
                durationMin: durationMinutes({ start: a.startsAt, end: a.endsAt }),
                notes: a.notes ?? "",
              }}
            />
          </section>
        )}
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getSchedulingOptions } from "@/server/services/scheduling/appointments";
import { getPatient } from "@/server/services/patients";
import { sp } from "@/server/page-helpers";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { Alert } from "@/components/ui/alert";
import { isIsoDate, isTime, todayIn } from "@/lib/dates";
import { z } from "zod";
import { AppointmentForm, type PatientOption } from "../appointment-form";
import { createAppointmentAction } from "../actions";

export const metadata: Metadata = { title: "Novi termin" };

export default async function NewAppointmentPage({ searchParams }: PageProps<"/appointments/new">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "appointments.write") || !can(ctx, "patients.read")) return <NoPermission />;
  const params = await searchParams;
  const opts = await getSchedulingOptions(ctx);

  const dateParam = sp(params.date);
  const timeParam = sp(params.time);
  const providerParam = sp(params.providerId);
  const patientParam = sp(params.patientId);

  let patient: PatientOption | null = null;
  if (patientParam && z.uuid().safeParse(patientParam).success) {
    const p = await getPatient(ctx, patientParam).catch(() => null);
    if (p && !p.patient.archivedAt) {
      patient = { id: p.patient.id, label: `${p.patient.firstName} ${p.patient.lastName}`, sub: `br. ${p.patient.patientNumber}` };
    }
  }

  const activeProviders = opts.providers.filter((p) => p.active);
  const providerId = activeProviders.some((p) => p.id === providerParam) ? providerParam! : activeProviders.length === 1 ? activeProviders[0].id : "";
  // Preselect the chair when the current location has exactly one.
  const linkedResource = opts.resources.filter((r) => r.active && r.locationId === ctx.locationId);
  const defaultType = opts.types.find((t) => t.active && t.name === "Pregled") ?? null;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Novi termin"
        back={<Link href="/calendar" className="text-sm text-slate-500 hover:text-slate-800">← Kalendar</Link>}
      />
      {activeProviders.length === 0 ? (
        <Alert tone="warning" title="Nema aktivnih doktora">
          Pre zakazivanja dodajte doktora u <Link href="/settings/schedule" className="underline">podešavanjima kalendara</Link>.
        </Alert>
      ) : (
        <AppointmentForm
          action={createAppointmentAction}
          mode="create"
          cancelHref={patient ? `/patients/${patient.id}` : "/calendar"}
          providers={opts.providers.map((p) => ({ id: p.id, name: p.displayName, active: p.active }))}
          resources={opts.resources.map((r) => ({ id: r.id, name: r.name, active: r.active, locationId: r.locationId }))}
          locations={opts.locations.map((l) => ({ id: l.id, name: l.name, active: l.active }))}
          types={opts.types.map((t) => ({ id: t.id, name: t.name, active: t.active, defaultDurationMin: t.defaultDurationMin }))}
          allowDoubleBooking={opts.settings.allowDoubleBooking}
          initial={{
            patient,
            providerId,
            resourceId: linkedResource.length === 1 ? linkedResource[0].id : "",
            locationId: ctx.locationId,
            appointmentTypeId: defaultType?.id ?? "",
            date: dateParam && isIsoDate(dateParam) ? dateParam : todayIn(ctx.timezone),
            startTime: timeParam && isTime(timeParam) ? timeParam : "",
            durationMin: defaultType?.defaultDurationMin ?? 30,
            notes: "",
          }}
        />
      )}
    </div>
  );
}

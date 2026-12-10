import { tenantDb } from "../db/tenant-db";
import { assertPermission, can, type TenantContext } from "../auth/context";
import { addDays, dayRangeUtc, startOfIsoWeek, startOfMonth, todayIn, addMonths } from "@/lib/dates";
import { APPOINTMENT_INCLUDE } from "./scheduling/appointments";

/**
 * Dashboard metrics. Every metric is computed by a fixed, tested query and carries its
 * definition and period so numbers are never ambiguous.
 */
export interface Metric {
  key: string;
  label: string;
  value: number;
  definition: string;
  period: string;
}

export async function getDashboard(ctx: TenantContext, now = new Date()) {
  const tz = ctx.timezone;
  const today = todayIn(tz, now);
  const db = tenantDb(ctx.tenantId);
  const metrics: Metric[] = [];
  let todayAppointments: Awaited<ReturnType<typeof db.appointment.findMany<{ include: typeof APPOINTMENT_INCLUDE }>>> = [];

  if (can(ctx, "appointments.read")) {
    const day = dayRangeUtc(today, tz);
    const weekStart = startOfIsoWeek(today);
    const week = { start: dayRangeUtc(weekStart, tz).start, end: dayRangeUtc(addDays(weekStart, 6), tz).end };
    const last30 = { start: dayRangeUtc(addDays(today, -29), tz).start, end: day.end };

    const from = new Date(Math.min(week.start.getTime(), last30.start.getTime()));
    const to = new Date(Math.max(week.end.getTime(), last30.end.getTime()));
    // Three counts in one round trip (raw SQL is not tenant-scoped automatically: tenantId passed explicitly).
    const [todays, [counts]] = await Promise.all([
      db.appointment.findMany({
        where: { startsAt: { gte: day.start, lt: day.end } },
        include: APPOINTMENT_INCLUDE,
        orderBy: { startsAt: "asc" },
      }),
      db.$queryRaw<{ week: bigint; no_show: bigint; cancelled: bigint }[]>`
        SELECT
          count(*) FILTER (WHERE "startsAt" >= ${week.start} AND "startsAt" < ${week.end} AND "status"::text NOT IN ('cancelled', 'no_show')) AS week,
          count(*) FILTER (WHERE "startsAt" >= ${last30.start} AND "startsAt" < ${last30.end} AND "status"::text = 'no_show') AS no_show,
          count(*) FILTER (WHERE "startsAt" >= ${last30.start} AND "startsAt" < ${last30.end} AND "status"::text = 'cancelled') AS cancelled
        FROM app."Appointment"
        WHERE "tenantId" = ${ctx.tenantId}::uuid AND "startsAt" >= ${from} AND "startsAt" < ${to}`,
    ]);
    const weekCount = Number(counts.week);
    const noShows = Number(counts.no_show);
    const cancellations = Number(counts.cancelled);
    todayAppointments = todays;
    const activeToday = todays.filter((a) => a.status !== "cancelled" && a.status !== "no_show");
    metrics.push(
      {
        key: "today",
        label: "Termini danas",
        value: activeToday.length,
        definition: "Zakazani, potvrđeni, u toku i završeni termini (bez otkazanih i nedolazaka).",
        period: "Danas",
      },
      {
        key: "week",
        label: "Termini ove nedelje",
        value: weekCount,
        definition: "Termini od ponedeljka do nedelje tekuće nedelje, bez otkazanih i nedolazaka.",
        period: "Tekuća nedelja",
      },
      {
        key: "noShow30",
        label: "Nedolasci (30 dana)",
        value: noShows,
        definition: "Termini označeni kao „nije došao” čiji je početak u poslednjih 30 dana.",
        period: "Poslednjih 30 dana",
      },
      {
        key: "cancel30",
        label: "Otkazani (30 dana)",
        value: cancellations,
        definition: "Otkazani termini čiji je početak bio u poslednjih 30 dana.",
        period: "Poslednjih 30 dana",
      },
    );
  }

  if (can(ctx, "patients.read")) {
    const monthStart = dayRangeUtc(startOfMonth(today), tz).start;
    const monthEnd = dayRangeUtc(addMonths(today, 1), tz).start;
    const [p] = await db.$queryRaw<{ new_patients: bigint; active: bigint }[]>`
      SELECT
        count(*) FILTER (WHERE "createdAt" >= ${monthStart} AND "createdAt" < ${monthEnd}) AS new_patients,
        count(*) FILTER (WHERE "archivedAt" IS NULL) AS active
      FROM app."Patient" WHERE "tenantId" = ${ctx.tenantId}::uuid`;
    const newPatients = Number(p.new_patients);
    const totalPatients = Number(p.active);
    metrics.push(
      {
        key: "newPatients",
        label: "Novi pacijenti (mesec)",
        value: newPatients,
        definition: "Pacijenti uneti u sistem tokom tekućeg kalendarskog meseca.",
        period: "Tekući mesec",
      },
      {
        key: "activePatients",
        label: "Aktivni pacijenti",
        value: totalPatients,
        definition: "Svi pacijenti koji nisu arhivirani.",
        period: "Ukupno",
      },
    );
  }

  if (can(ctx, "followup.read")) {
    const { countOpenTasks } = await import("./followup/tasks");
    const c = await countOpenTasks(ctx);
    metrics.push({
      key: "followUps",
      label: "Za kontaktirati",
      value: c.open,
      definition: `Otvoreni zadaci praćenja (propušteni/otkazani termini, kontrole, nezavršeni planovi, redovni pregledi${can(ctx, "finance.read") ? ", dugovanja" : ""}). Od toga kasni: ${c.overdue}.`,
      period: c.overdue ? `${c.overdue} kasni` : "Trenutno",
    });
  }
  return { today, metrics, todayAppointments };
}

export function assertDashboardAccess(ctx: TenantContext) {
  if (!can(ctx, "appointments.read") && !can(ctx, "patients.read")) assertPermission(ctx, "appointments.read");
}

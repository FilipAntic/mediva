import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageTour } from "@/components/guide/page-tour";
import { CALENDAR_TOUR } from "@/lib/guide/tours";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getSchedulingOptions, listAppointments, type AppointmentWithRelations } from "@/server/services/scheduling/appointments";
import { sp } from "@/server/page-helpers";
import { workingRangesUtc } from "@/server/services/scheduling/rules";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { LinkButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { AutoSubmitSelect } from "@/components/auto-submit-select";
import { t } from "@/i18n";
import {
  addDays, addMonths, formatIsoDate, formatMonth, isIsoDate, isoWeekday, minutesToTime, monthGrid,
  startOfIsoWeek, startOfMonth, todayIn, utcToZoned,
} from "@/lib/dates";
import { layoutColumn } from "@/lib/calendar-layout";
import { cn } from "@/lib/utils";
import type { WorkingHours } from "@/lib/validation";
import { isGoogleCalendarAvailable } from "@/server/google/availability";
import { getGoogleCalendarStatus } from "@/server/services/google-calendar";
import { GoogleCalendarCard, GoogleConnectResult, isGoogleConnectOutcome } from "@/components/scheduling/google-calendar-card";
import { disconnectGoogleCalendarAction, retryGoogleCalendarSyncAction } from "./google-calendar-actions";

export const metadata: Metadata = { title: "Kalendar" };

type View = "day" | "week" | "month";
const PX_PER_MIN = 1.2;
const SLOT_LINK_MIN = 30;

function href(view: View, date: string, provider?: string) {
  const s = new URLSearchParams({ view, date });
  if (provider) s.set("provider", provider);
  return `/calendar?${s}`;
}

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "appointments.read")) return <NoPermission />;
  const params = await searchParams;
  const tz = ctx.timezone;
  const today = todayIn(tz);
  const viewParam = sp(params.view);
  const view: View = viewParam === "week" || viewParam === "month" ? viewParam : "day";
  const dateParam = sp(params.date);
  const date = dateParam && isIsoDate(dateParam) ? dateParam : today;
  const opts = await getSchedulingOptions(ctx);
  const providerParam = sp(params.provider);
  const providerId = opts.providers.some((p) => p.id === providerParam) ? providerParam : undefined;
  const canWrite = can(ctx, "appointments.write");

  let from = date, to = date, prev = addDays(date, -1), next = addDays(date, 1), title = formatIsoDate(date, "long");
  if (view === "week") {
    from = startOfIsoWeek(date); to = addDays(from, 6); prev = addDays(from, -7); next = addDays(from, 7);
    title = `${formatIsoDate(from)} – ${formatIsoDate(to)}`;
  } else if (view === "month") {
    const grid = monthGrid(date);
    from = grid[0]; to = grid[41]; prev = addMonths(date, -1); next = addMonths(date, 1);
    title = formatMonth(date);
  }

  // With several offices the calendar shows the user's current location (switch in the sidebar).
  const multiLocation = ctx.locationCount > 1;
  const [appointments, googleStatus] = await Promise.all([
    listAppointments(ctx, { from, to, providerId, locationId: multiLocation ? ctx.locationId : undefined }),
    isGoogleCalendarAvailable() ? getGoogleCalendarStatus(ctx) : null,
  ]);
  const googleOutcome = sp(params.google);
  const saved = sp(params.saved);
  const outside = sp(params.outside);

  return (
    <>
      <Suspense><PageTour ctx={ctx} tour={CALENDAR_TOUR} /></Suspense>
      <PageHeader
        title="Kalendar"
        description={<><span className="capitalize">{title}</span>{multiLocation && <span> · {opts.location.name}</span>}</>}
        actions={canWrite && <LinkButton href={`/appointments/new?date=${date}${providerId ? `&providerId=${providerId}` : ""}`}><CalendarPlus aria-hidden />Novi termin</LinkButton>}
      />
      {saved && <Alert tone="success" className="mb-4">Termin je sačuvan.</Alert>}
      {outside && <Alert tone="warning" className="mb-4">Termin je zakazan van radnog vremena lokacije.</Alert>}
      {isGoogleConnectOutcome(googleOutcome) && <GoogleConnectResult outcome={googleOutcome} />}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-lg border border-slate-200 bg-white shadow-sm">
          <Link href={href(view, prev, providerId)} className="flex size-9 items-center justify-center hover:bg-slate-50" aria-label={t.common.previous}>
            <ChevronLeft className="size-4" />
          </Link>
          <Link href={href(view, today, providerId)} className="border-x border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50">{t.common.today}</Link>
          <Link href={href(view, next, providerId)} className="flex size-9 items-center justify-center hover:bg-slate-50" aria-label={t.common.next}>
            <ChevronRight className="size-4" />
          </Link>
        </div>
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm" data-tour="calendar-view" role="tablist" aria-label="Prikaz">
          {(["day", "week", "month"] as View[]).map((v) => (
            <Link
              key={v}
              href={href(v, date, providerId)}
              role="tab"
              aria-selected={v === view}
              className={cn("rounded-md px-3 py-1.5 text-sm font-medium", v === view ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-50")}
            >
              {t.calendarView[v]}
            </Link>
          ))}
        </div>
        <form className="flex items-center gap-2" action="/calendar" data-tour="calendar-provider">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="date" value={date} />
          <label htmlFor="provider-filter" className="sr-only">Doktor</label>
          <AutoSubmitSelect
            id="provider-filter"
            name="provider"
            defaultValue={providerId ?? ""}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm shadow-sm"
          >
            <option value="">Svi doktori</option>
            {opts.providers.filter((p) => p.active || p.id === providerId).map((p) => (
              <option key={p.id} value={p.id}>{p.displayName}</option>
            ))}
          </AutoSubmitSelect>
          <noscript><button type="submit" className="text-sm">Primeni</button></noscript>
        </form>
      </div>

      {opts.providers.filter((p) => p.active).length === 0 && (
        <Alert tone="info" className="mb-4" title="Nema aktivnih doktora">
          Da biste zakazivali termine, označite zaposlene kao doktore u{" "}
          <Link href="/settings/staff" className="underline">podešavanjima zaposlenih</Link>.
        </Alert>
      )}

      {view === "month" ? (
        <MonthView date={date} today={today} tz={tz} appointments={appointments} providerId={providerId} />
      ) : (
        <TimeGrid
          view={view}
          days={view === "day" ? [date] : Array.from({ length: 7 }, (_, i) => addDays(from, i))}
          today={today}
          tz={tz}
          appointments={appointments}
          providers={opts.providers.filter((p) => (providerId ? p.id === providerId : p.active || appointments.some((a) => a.providerId === p.id)))}
          workingHours={opts.location.workingHours}
          canWrite={canWrite}
          providerId={providerId}
        />
      )}
      {googleStatus && (
        <div data-tour="calendar-google">
          <GoogleCalendarCard
            status={googleStatus}
            timeZone={tz}
            actions={{ retryAction: retryGoogleCalendarSyncAction, disconnectAction: disconnectGoogleCalendarAction }}
          />
        </div>
      )}
    </>
  );
}

function gridBounds(days: string[], wh: WorkingHours, appts: AppointmentWithRelations[], tz: string) {
  let start = 8 * 60, end = 20 * 60;
  const intervals = days.flatMap((d) => wh[String(isoWeekday(d)) as keyof WorkingHours] ?? []);
  if (intervals.length) {
    start = Math.min(...intervals.map((i) => Number(i.start.slice(0, 2)) * 60));
    end = Math.max(...intervals.map((i) => Math.ceil((Number(i.end.slice(0, 2)) * 60 + Number(i.end.slice(3))) / 60) * 60));
  }
  for (const a of appts) {
    const s = utcToZoned(a.startsAt, tz), e = utcToZoned(a.endsAt, tz);
    start = Math.min(start, Math.floor(s.minutes / 60) * 60);
    end = Math.max(end, e.date !== s.date ? 24 * 60 : Math.ceil(e.minutes / 60) * 60);
  }
  return { start, end: Math.min(end, 24 * 60) };
}

function TimeGrid({
  view, days, today, tz, appointments, providers, workingHours, canWrite, providerId,
}: {
  view: "day" | "week";
  days: string[];
  today: string;
  tz: string;
  appointments: AppointmentWithRelations[];
  providers: { id: string; displayName: string; color: string }[];
  workingHours: WorkingHours;
  canWrite: boolean;
  providerId?: string;
}) {
  const { start, end } = gridBounds(days, workingHours, appointments, tz);
  const height = (end - start) * PX_PER_MIN;
  // Columns: day view → one per provider; week view → one per day.
  const columns =
    view === "day"
      ? providers.map((p) => ({ key: p.id, date: days[0], providerId: p.id, label: p.displayName, color: p.color }))
      : days.map((d) => ({ key: d, date: d, providerId: providerId ?? null, label: formatIsoDate(d, "weekdayShort"), color: null as string | null }));

  if (columns.length === 0) {
    return <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Nema doktora za prikaz.</div>;
  }

  const hours: number[] = [];
  for (let m = start; m < end; m += 60) hours.push(m);
  const nowParts = utcToZoned(new Date(), tz);

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="grid min-w-max" style={{ gridTemplateColumns: `4rem repeat(${columns.length}, minmax(${view === "day" ? "12rem" : "8.5rem"}, 1fr))` }}>
        <div className="sticky left-0 z-10 border-b border-slate-200 bg-white" />
        {columns.map((c) => (
          <div key={c.key} className={cn("border-b border-l border-slate-200 px-2 py-2 text-center text-sm font-medium", c.date === today && view === "week" && "bg-teal-50 text-teal-800")}>
            {view === "week" ? (
              <Link href={href("day", c.date, providerId)} className="capitalize hover:underline">{c.label}</Link>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: c.color ?? undefined }} aria-hidden />
                {c.label}
              </span>
            )}
          </div>
        ))}

        <div className="sticky left-0 z-10 bg-white" style={{ height }}>
          {hours.map((m) => (
            <div key={m} className="relative text-right text-xs text-slate-400" style={{ height: 60 * PX_PER_MIN }}>
              <span className="absolute -top-2 right-2">{minutesToTime(m)}</span>
            </div>
          ))}
        </div>

        {columns.map((c) => {
          const working = workingRangesUtc(c.date, workingHours, tz).map((r) => ({
            s: utcToZoned(r.start, tz).minutes,
            e: utcToZoned(r.end, tz).date !== c.date ? 24 * 60 : utcToZoned(r.end, tz).minutes,
          }));
          const items = appointments
            .filter((a) => utcToZoned(a.startsAt, tz).date === c.date && (!c.providerId || a.providerId === c.providerId))
            .map((a) => {
              const s = utcToZoned(a.startsAt, tz);
              const e = utcToZoned(a.endsAt, tz);
              return { a, start: s.minutes, end: e.date !== s.date ? 24 * 60 : e.minutes };
            });
          const laid = layoutColumn(items);
          const slotLinks: number[] = [];
          for (let m = start; m < end; m += SLOT_LINK_MIN) slotLinks.push(m);

          return (
            <div key={c.key} className="relative border-l border-slate-200" style={{ height }}>
              {/* non-working background */}
              <div className="absolute inset-0 bg-slate-100/70" aria-hidden />
              {working.map((w, i) => (
                <div key={i} className="absolute inset-x-0 bg-white" style={{ top: (Math.max(w.s, start) - start) * PX_PER_MIN, height: (Math.min(w.e, end) - Math.max(w.s, start)) * PX_PER_MIN }} aria-hidden />
              ))}
              {hours.map((m) => (
                <div key={m} className="absolute inset-x-0 border-t border-slate-100" style={{ top: (m - start) * PX_PER_MIN }} aria-hidden />
              ))}
              {canWrite && slotLinks.map((m) => (
                <Link
                  key={m}
                  data-tour={c === columns[0] && m === start ? "calendar-slot" : undefined}
                  href={`/appointments/new?date=${c.date}&time=${minutesToTime(m)}${c.providerId ? `&providerId=${c.providerId}` : ""}`}
                  className="group absolute inset-x-0 block hover:bg-teal-50/70"
                  style={{ top: (m - start) * PX_PER_MIN, height: SLOT_LINK_MIN * PX_PER_MIN }}
                  aria-label={`Novi termin ${formatIsoDate(c.date)} u ${minutesToTime(m)}`}
                >
                  <span className="hidden px-1.5 text-[11px] font-medium text-teal-700 group-hover:inline">+ {minutesToTime(m)}</span>
                </Link>
              ))}
              {c.date === today && nowParts.minutes >= start && nowParts.minutes <= end && (
                <div className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-red-500" style={{ top: (nowParts.minutes - start) * PX_PER_MIN }} aria-hidden />
              )}
              {laid.map(({ a, start: s, end: e, lane, lanes }) => {
                const inactive = a.status === "cancelled" || a.status === "no_show";
                const color = view === "week" && !providerId ? a.provider.color : (a.appointmentType?.color ?? a.provider.color);
                return (
                  <Link
                    key={a.id}
                    href={`/appointments/${a.id}`}
                    className={cn(
                      "absolute z-10 overflow-hidden rounded-md border border-l-4 bg-white px-1.5 py-1 text-xs shadow-sm hover:z-30 hover:shadow-md",
                      inactive && "opacity-50",
                    )}
                    style={{
                      top: (s - start) * PX_PER_MIN + 1,
                      height: Math.max((e - s) * PX_PER_MIN - 2, 18),
                      left: `calc(${(lane / lanes) * 100}% + 2px)`,
                      width: `calc(${100 / lanes}% - 4px)`,
                      borderColor: `${color}55`,
                      borderLeftColor: color,
                      background: `${color}12`,
                    }}
                    title={`${minutesToTime(s)}–${minutesToTime(e)} ${a.patient.firstName} ${a.patient.lastName} · ${t.appointmentStatus[a.status]}`}
                  >
                    <span className={cn("block truncate font-medium text-slate-900", inactive && "line-through")}>
                      {a.patient.lastName} {a.patient.firstName}
                    </span>
                    <span className="block truncate text-slate-600">
                      {minutesToTime(s)} · {a.appointmentType?.name ?? t.appointmentStatus[a.status]}
                    </span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MonthView({
  date, today, tz, appointments, providerId,
}: {
  date: string;
  today: string;
  tz: string;
  appointments: AppointmentWithRelations[];
  providerId?: string;
}) {
  const grid = monthGrid(date);
  const month = startOfMonth(date).slice(0, 7);
  const byDay = new Map<string, AppointmentWithRelations[]>();
  for (const a of appointments) {
    if (a.status === "cancelled") continue;
    const d = utcToZoned(a.startsAt, tz).date;
    byDay.set(d, [...(byDay.get(d) ?? []), a]);
  }
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium uppercase tracking-wide text-slate-500">
        {(["1", "2", "3", "4", "5", "6", "7"] as const).map((d) => <div key={d} className="py-2">{t.weekdaysShort[d]}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {grid.map((d) => {
          const items = byDay.get(d) ?? [];
          return (
            <Link
              key={d}
              href={href("day", d, providerId)}
              className={cn("min-h-28 border-b border-r border-slate-100 p-1.5 hover:bg-slate-50", d.slice(0, 7) !== month && "bg-slate-50/60 text-slate-400")}
            >
              <span className={cn("mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs font-medium", d === today && "bg-teal-700 text-white")}>
                {Number(d.slice(8))}
              </span>
              <ul className="space-y-0.5">
                {items.slice(0, 3).map((a) => (
                  <li key={a.id} className="flex items-center gap-1 truncate text-[11px] text-slate-700">
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: a.provider.color }} aria-hidden />
                    <span className="tabular-nums">{utcToZoned(a.startsAt, tz).time}</span>
                    <span className="truncate">{a.patient.lastName}</span>
                  </li>
                ))}
                {items.length > 3 && <li className="text-[11px] font-medium text-teal-700">+{items.length - 3} još</li>}
              </ul>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

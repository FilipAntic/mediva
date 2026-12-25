import type { Metadata } from "next";
import { LogoMark } from "@/components/brand/logo-mark";
import { buttonVariants } from "@/components/ui/button";
import { formatIsoDate, utcToZoned } from "@/lib/dates";
import { appointmentCalendarEvent, calendarLinkState, googleCalendarUrl } from "@/lib/reminders/calendar-event";
import { findReminderCalendarAppointment, type ReminderCalendarAppointment } from "@/server/services/appointment-reminders";

export const metadata: Metadata = { title: "Dodaj termin u kalendar" };

/**
 * Opened from the "Dodaj u kalendar" button of a WhatsApp reminder, without signing in. Shows the appointment at its
 * current time, with the clinic and address only; an unknown or expired code shows nothing about anyone.
 */
export default async function ReminderCalendarPage({ params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  const appointment = await findReminderCalendarAppointment(kod);
  const state = appointment ? calendarLinkState(appointment, new Date()) : "expired";
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-teal-50 to-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <LogoMark className="mx-auto mb-3 size-11 shadow-sm" />
          <p className="text-xl font-semibold tracking-tight text-slate-900">Mediva</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {!appointment || state === "expired" ? (
            <p className="text-center text-slate-700">Link nije važeći.</p>
          ) : state === "cancelled" ? (
            <p className="text-center text-slate-700">Ovaj termin u ordinaciji {appointment.clinicName} je otkazan.</p>
          ) : (
            <AddToCalendar code={kod} appointment={appointment} />
          )}
        </div>
      </div>
    </main>
  );
}

function AddToCalendar({ code, appointment }: { code: string; appointment: ReminderCalendarAppointment }) {
  const local = utcToZoned(appointment.startsAt, appointment.timeZone);
  const event = appointmentCalendarEvent(appointment);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">{event.title}</h1>
        <p className="mt-1 text-slate-700">
          {formatIsoDate(local.date, "long")} u {local.time}
        </p>
        {event.location && <p className="mt-1 text-sm text-slate-500">{event.location}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <a className={buttonVariants({ size: "lg" })} href={googleCalendarUrl(event)} rel="noopener noreferrer">
          Google Calendar
        </a>
        <a className={buttonVariants({ variant: "secondary", size: "lg" })} href={`/podsetnik/${code}/ics`}>
          Apple ili drugi kalendar
        </a>
      </div>
    </div>
  );
}

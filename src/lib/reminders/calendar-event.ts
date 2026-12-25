import type { AppointmentStatus } from "@prisma/client";

/**
 * "Dodaj u kalendar" from a WhatsApp reminder, the pure part: the link code, whether a link still works, and the
 * calendar event as a Google Calendar link or an .ics file. The event carries only the clinic, the time and the
 * address: never the patient's name or anything clinical.
 */

/** 16 random bytes in base64url: 22 characters, unguessable. */
export const CALENDAR_CODE_BYTES = 16;
const CALENDAR_CODE_PATTERN = /^[A-Za-z0-9_-]{22}$/;

export function isCalendarCode(value: string): boolean {
  return CALENDAR_CODE_PATTERN.test(value);
}

export type CalendarLinkState = "valid" | "cancelled" | "expired";

const CANCELLED_STATUSES: ReadonlySet<AppointmentStatus> = new Set(["cancelled", "no_show"]);

/** A link works until the appointment ends; a cancelled appointment says so instead of offering the event. */
export function calendarLinkState(appointment: { status: AppointmentStatus; endsAt: Date }, now: Date): CalendarLinkState {
  if (appointment.endsAt.getTime() <= now.getTime()) return "expired";
  return CANCELLED_STATUSES.has(appointment.status) ? "cancelled" : "valid";
}

export interface CalendarEvent {
  title: string;
  startsAt: Date;
  endsAt: Date;
  location: string | null;
}

export function appointmentCalendarEvent(input: { clinicName: string; startsAt: Date; endsAt: Date; address: string | null }): CalendarEvent {
  const location = input.address?.trim() || null;
  return { title: `Termin – ${input.clinicName}`, startsAt: input.startsAt, endsAt: input.endsAt, location };
}

/** UTC in the basic format both Google Calendar and iCalendar take, e.g. 20270108T083000Z. */
function toCalendarUtc(instant: Date): string {
  return instant.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

const GOOGLE_CALENDAR_TEMPLATE_URL = "https://calendar.google.com/calendar/render";

export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${toCalendarUtc(event.startsAt)}/${toCalendarUtc(event.endsAt)}`,
  });
  if (event.location) params.set("location", event.location);
  return `${GOOGLE_CALENDAR_TEMPLATE_URL}?${params}`;
}

/** RFC 5545 text: backslash, semicolon, comma and line breaks escaped. */
function escapeIcsText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** One VEVENT; `uid` stays the same for one reminder, so importing it again updates the event instead of adding one. */
export function icsDocument(event: CalendarEvent, options: { uid: string; generatedAt: Date }): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mediva//Podsetnik//SR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${options.uid}`,
    `DTSTAMP:${toCalendarUtc(options.generatedAt)}`,
    `DTSTART:${toCalendarUtc(event.startsAt)}`,
    `DTEND:${toCalendarUtc(event.endsAt)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    ...(event.location ? [`LOCATION:${escapeIcsText(event.location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.join("\r\n")}\r\n`;
}

import type { GoogleEventBody } from "./calendar-api";

/**
 * How a Mediva appointment looks in the doctor's Google Calendar. Agreed with the user (2026-12-12):
 * the title carries the patient's full name; diagnosis, notes, phone and date of birth never leave Mediva.
 */
export type AppointmentForCalendar = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  patient: { firstName: string; lastName: string };
  location: { name: string; address: string | null };
  resourceName: string | null;
};

export type CalendarEventContext = {
  /** The clinic's IANA time zone, so Google shows the event in clinic time. */
  timeZone: string;
  /** Base URL of the Mediva app, for the link back to the appointment. */
  appUrl: string;
};

const EVENT_TITLE_PREFIX = "Termin";
const SOURCE_TITLE = "Mediva";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Google lets the caller choose event ids (5–1024 characters of base32hex: a–v, 0–9). A UUID's hex digits
 * are a subset, so the hyphen-free appointment id is a valid, stable id: retries can never duplicate events.
 */
export function googleEventIdFor(appointmentId: string): string {
  const normalized = appointmentId.toLowerCase();
  if (!UUID_PATTERN.test(normalized)) throw new Error("Appointment id is not a UUID");
  return normalized.replaceAll("-", "");
}

export function buildGoogleEvent(appointment: AppointmentForCalendar, context: CalendarEventContext): GoogleEventBody {
  const appointmentUrl = `${context.appUrl}/appointments/${appointment.id}`;
  return {
    id: googleEventIdFor(appointment.id),
    summary: `${EVENT_TITLE_PREFIX} – ${patientFullName(appointment.patient)}`,
    location: [appointment.location.name, appointment.location.address].filter(Boolean).join(", "),
    description: describeAppointment(appointment.resourceName, appointmentUrl),
    start: { dateTime: appointment.startsAt.toISOString(), timeZone: context.timeZone },
    end: { dateTime: appointment.endsAt.toISOString(), timeZone: context.timeZone },
    status: "confirmed",
    source: { title: SOURCE_TITLE, url: appointmentUrl },
  };
}

function patientFullName(patient: AppointmentForCalendar["patient"]): string {
  return `${patient.firstName.trim()} ${patient.lastName.trim()}`;
}

function describeAppointment(resourceName: string | null, appointmentUrl: string): string {
  const lines = resourceName ? [`Stolica: ${resourceName}`] : [];
  lines.push(`Otvori u Medivi: ${appointmentUrl}`);
  return lines.join("\n");
}

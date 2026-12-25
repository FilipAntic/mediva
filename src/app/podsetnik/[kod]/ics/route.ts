import { NextResponse } from "next/server";
import { appointmentCalendarEvent, calendarLinkState, icsDocument } from "@/lib/reminders/calendar-event";
import { findReminderCalendarAppointment } from "@/server/services/appointment-reminders";

/** The reminder's appointment as an .ics file (iPhone, Outlook and other calendars). Same rules as the page. */
export async function GET(_request: Request, { params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  const appointment = await findReminderCalendarAppointment(kod);
  const now = new Date();
  if (!appointment || calendarLinkState(appointment, now) !== "valid") {
    return new NextResponse("Link nije važeći.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const ics = icsDocument(appointmentCalendarEvent(appointment), { uid: appointment.uid, generatedAt: now });
  return new NextResponse(ics, {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="termin.ics"' },
  });
}

import { describe, expect, it } from "vitest";
import {
  appointmentCalendarEvent,
  calendarLinkState,
  googleCalendarUrl,
  icsDocument,
  isCalendarCode,
} from "@/lib/reminders/calendar-event";

const startsAt = new Date("2027-01-08T08:30:00.000Z");
const endsAt = new Date("2027-01-08T09:00:00.000Z");
const event = appointmentCalendarEvent({ clinicName: "Ordinacija Osmeh", startsAt, endsAt, address: "Ljermontova 13, Beograd" });

describe("isCalendarCode", () => {
  it("accepts 22 base64url characters", () => {
    expect(isCalendarCode("abcDEF0123456789_-xyzQ")).toBe(true);
  });

  it("rejects other lengths and characters", () => {
    expect(isCalendarCode("")).toBe(false);
    expect(isCalendarCode("abcDEF0123456789_-xyz")).toBe(false);
    expect(isCalendarCode("abcDEF0123456789_-xyz/")).toBe(false);
    expect(isCalendarCode("abcDEF0123456789_-xyzQQ")).toBe(false);
  });
});

describe("calendarLinkState", () => {
  it("is valid before the appointment ends", () => {
    expect(calendarLinkState({ status: "scheduled", endsAt }, new Date("2027-01-08T08:59:59Z"))).toBe("valid");
  });

  it("expires when the appointment ends", () => {
    expect(calendarLinkState({ status: "confirmed", endsAt }, endsAt)).toBe("expired");
  });

  it("says cancelled for a cancelled appointment still ahead", () => {
    expect(calendarLinkState({ status: "cancelled", endsAt }, new Date("2027-01-07T10:00:00Z"))).toBe("cancelled");
  });

  it("expires a cancelled appointment after its time too", () => {
    expect(calendarLinkState({ status: "cancelled", endsAt }, new Date("2027-01-09T10:00:00Z"))).toBe("expired");
  });
});

describe("appointmentCalendarEvent", () => {
  it("names the clinic and keeps the address", () => {
    expect(event).toEqual({ title: "Termin – Ordinacija Osmeh", startsAt, endsAt, location: "Ljermontova 13, Beograd" });
  });

  it("drops an empty address", () => {
    expect(appointmentCalendarEvent({ clinicName: "X", startsAt, endsAt, address: "  " }).location).toBeNull();
    expect(appointmentCalendarEvent({ clinicName: "X", startsAt, endsAt, address: null }).location).toBeNull();
  });
});

describe("googleCalendarUrl", () => {
  it("prefills title, UTC times and location", () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Termin – Ordinacija Osmeh");
    expect(url.searchParams.get("dates")).toBe("20270108T083000Z/20270108T090000Z");
    expect(url.searchParams.get("location")).toBe("Ljermontova 13, Beograd");
  });

  it("leaves out the location when there is none", () => {
    const url = new URL(googleCalendarUrl({ ...event, location: null }));
    expect(url.searchParams.has("location")).toBe(false);
  });
});

describe("icsDocument", () => {
  const generatedAt = new Date("2027-01-07T08:00:00.000Z");

  it("builds one event with CRLF lines and escaped text", () => {
    const ics = icsDocument(event, { uid: "r1@mediva.rs", generatedAt });
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.split("\r\n")).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Mediva//Podsetnik//SR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:r1@mediva.rs",
      "DTSTAMP:20270107T080000Z",
      "DTSTART:20270108T083000Z",
      "DTEND:20270108T090000Z",
      "SUMMARY:Termin – Ordinacija Osmeh",
      "LOCATION:Ljermontova 13\\, Beograd",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
  });

  it("escapes semicolons, backslashes and line breaks and leaves out a missing location", () => {
    const ics = icsDocument({ ...event, title: "A;B\\C\nD", location: null }, { uid: "r2@mediva.rs", generatedAt });
    expect(ics).toContain("SUMMARY:A\\;B\\\\C\\nD\r\n");
    expect(ics).not.toContain("LOCATION:");
  });
});

import { describe, expect, it } from "vitest";
import { type AppointmentForCalendar, buildGoogleEvent, googleEventIdFor } from "@/server/google/event-mapping";

const appointment: AppointmentForCalendar = {
  id: "3f2a9c1e-7b4d-4e8a-9f10-2c3d4e5f6a7b",
  startsAt: new Date("2026-12-14T08:00:00.000Z"),
  endsAt: new Date("2026-12-14T08:30:00.000Z"),
  patient: { firstName: "Petar", lastName: "Petrović" },
  location: { name: "Ordinacija Centar", address: "Knez Mihailova 1, Beograd" },
  resourceName: "Stolica 2",
};
const context = { timeZone: "Europe/Belgrade", appUrl: "https://app.mediva.rs" };

describe("Google event id", () => {
  it("is the appointment id without hyphens, which Google accepts as a custom event id", () => {
    const eventId = googleEventIdFor(appointment.id);
    expect(eventId).toBe("3f2a9c1e7b4d4e8a9f102c3d4e5f6a7b");
    // Google: 5–1024 characters from base32hex (a–v, 0–9).
    expect(eventId).toMatch(/^[a-v0-9]{5,1024}$/);
  });

  it("is lower case even when the id is not", () => {
    expect(googleEventIdFor("3F2A9C1E-7B4D-4E8A-9F10-2C3D4E5F6A7B")).toBe("3f2a9c1e7b4d4e8a9f102c3d4e5f6a7b");
  });

  it("rejects a value that is not a UUID", () => {
    expect(() => googleEventIdFor("not-a-uuid")).toThrow();
  });
});

describe("appointment → Google event", () => {
  it("titles the event with the patient's full name", () => {
    expect(buildGoogleEvent(appointment, context).summary).toBe("Termin – Petar Petrović");
  });

  it("uses the exact start and end with the clinic's time zone", () => {
    const event = buildGoogleEvent(appointment, context);
    expect(event.start).toEqual({ dateTime: "2026-12-14T08:00:00.000Z", timeZone: "Europe/Belgrade" });
    expect(event.end).toEqual({ dateTime: "2026-12-14T08:30:00.000Z", timeZone: "Europe/Belgrade" });
  });

  it("puts the location name and address in the location", () => {
    expect(buildGoogleEvent(appointment, context).location).toBe("Ordinacija Centar, Knez Mihailova 1, Beograd");
  });

  it("uses only the location name when there is no address", () => {
    const withoutAddress = { ...appointment, location: { name: "Ordinacija Centar", address: null } };
    expect(buildGoogleEvent(withoutAddress, context).location).toBe("Ordinacija Centar");
  });

  it("links back to the appointment in Mediva", () => {
    const event = buildGoogleEvent(appointment, context);
    const link = `https://app.mediva.rs/appointments/${appointment.id}`;
    expect(event.source).toEqual({ title: "Mediva", url: link });
    expect(event.description).toContain(link);
  });

  it("names the chair in the description, and leaves it out when there is none", () => {
    expect(buildGoogleEvent(appointment, context).description).toContain("Stolica: Stolica 2");
    expect(buildGoogleEvent({ ...appointment, resourceName: null }, context).description).not.toContain("Stolica:");
  });

  it("is always a confirmed event with the derived id", () => {
    const event = buildGoogleEvent(appointment, context);
    expect(event.status).toBe("confirmed");
    expect(event.id).toBe(googleEventIdFor(appointment.id));
  });

  it("trims stray spaces in names", () => {
    const spaced = { ...appointment, patient: { firstName: " Ana ", lastName: "Jović  " } };
    expect(buildGoogleEvent(spaced, context).summary).toBe("Termin – Ana Jović");
  });
});

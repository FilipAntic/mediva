export interface TourStep {
  /** The element with this `data-tour` value. A step whose element is not on screen (role, phone) is skipped. */
  target: string;
  title: string;
  body: string;
}

export interface Tour {
  /** Stored once finished or skipped, so never rename it: "tour.<name>". */
  key: `tour.${string}`;
  /** The day it reached production (ISO date). Members who joined earlier already know their way around. */
  introducedOn: string;
  steps: readonly TourStep[];
}

export const WELCOME_TOUR: Tour = {
  key: "tour.welcome",
  introducedOn: "2026-12-18",
  steps: [
    { target: "menu", title: "Ovo je glavni meni", body: "Odavde otvarate kalendar, pacijente i ostale delove aplikacije. Vidite samo ono za šta imate dozvolu." },
    { target: "onboarding-checklist", title: "Počnite odavde", body: "Lista vas vodi kroz prve korake. Redosled nije bitan, a završeni koraci se sami označavaju." },
    { target: "new-appointment", title: "Zakažite termin", body: "Ako pacijent još nije u Medivi, možete ga dodati usput, samo sa imenom i telefonom." },
    { target: "search", title: "Brzo pronađite pacijenta", body: "Ukucajte ime, telefon ili broj kartona, sa bilo koje stranice." },
    { target: "account", title: "Vaša podešavanja", body: "Na stranici Moj nalog uključujete i isključujete vodič, savete i novosti." },
  ],
};

export interface TourMember {
  isEnabled: boolean;
  hasSeen: boolean;
  memberSince: Date;
}

export function shouldStartTour(tour: Tour, member: TourMember): boolean {
  return member.isEnabled && !member.hasSeen && member.memberSince >= new Date(`${tour.introducedOn}T00:00:00.000Z`);
}

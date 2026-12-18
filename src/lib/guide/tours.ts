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

/** The day tours reached production. Check it before the deploy. */
const TOURS_INTRODUCED_ON = "2026-12-18";

export const WELCOME_TOUR: Tour = {
  key: "tour.welcome",
  introducedOn: TOURS_INTRODUCED_ON,
  steps: [
    { target: "menu", title: "Ovo je glavni meni", body: "Odavde otvarate kalendar, pacijente i ostale delove aplikacije. Vidite samo ono za šta imate dozvolu." },
    { target: "onboarding-checklist", title: "Počnite odavde", body: "Lista vas vodi kroz prve korake. Redosled nije bitan, a završeni koraci se sami označavaju." },
    { target: "new-appointment", title: "Zakažite termin", body: "Ako pacijent još nije u Medivi, možete ga dodati usput, samo sa imenom i telefonom." },
    { target: "search", title: "Brzo pronađite pacijenta", body: "Ukucajte ime, telefon ili broj kartona, sa bilo koje stranice." },
    { target: "account", title: "Vaša podešavanja", body: "Na stranici Moj nalog uključujete i isključujete vodič, savete i novosti." },
  ],
};

export const CALENDAR_TOUR: Tour = {
  key: "tour.calendar",
  introducedOn: TOURS_INTRODUCED_ON,
  steps: [
    { target: "calendar-view", title: "Dan, nedelja ili mesec", body: "Izaberite koliko termina želite da vidite odjednom." },
    { target: "calendar-provider", title: "Termini jednog doktora", body: "Izaberite doktora da biste videli samo njegov raspored." },
    { target: "calendar-slot", title: "Kliknite na slobodno vreme", body: "Otvara se novi termin, a datum i vreme su već popunjeni." },
    { target: "calendar-google", title: "Termini i u Google Kalendaru", body: "Povežite svoj Google nalog i termine ćete videti i na telefonu." },
  ],
};

export const PATIENT_RECORD_TOUR: Tour = {
  key: "tour.patient-record",
  introducedOn: TOURS_INTRODUCED_ON,
  steps: [
    { target: "patient-tabs", title: "Sve o pacijentu na jednom mestu", body: "Karton je podeljen na delove. Vidite one za koje imate dozvolu." },
    { target: "patient-appointment", title: "Zakažite iz kartona", body: "Otvara se novi termin, a pacijent je već izabran." },
    { target: "patient-visit", title: "Počnite posetu", body: "U poseti upisujete belešku i usluge koje ste uradili." },
    { target: "patient-consents", title: "Saglasnosti za komunikaciju", body: "Zabeležite da li pacijent pristaje na podsetnike. Istorija promena se čuva." },
  ],
};

export const PATIENT_FINANCE_TOUR: Tour = {
  key: "tour.patient-finance",
  introducedOn: TOURS_INTRODUCED_ON,
  steps: [
    { target: "finance-summary", title: "Koliko je pacijent dužan", body: "Saldo se računa sam, iz usluga upisanih u posetama i evidentiranih uplata." },
    { target: "finance-payment", title: "Evidentirajte uplatu", body: "Upišite iznos i način plaćanja. Saldo se odmah menja." },
    { target: "finance-ledger", title: "Sve usluge i uplate", body: "Pogrešna uplata se stornira, a ne briše, pa uvek vidite šta se dogodilo." },
  ],
};

export const TOURS: readonly Tour[] = [WELCOME_TOUR, CALENDAR_TOUR, PATIENT_RECORD_TOUR, PATIENT_FINANCE_TOUR];

export interface TourMember {
  isEnabled: boolean;
  hasSeen: boolean;
  /** Asked for the tours again, so how long they have been a member does not matter. */
  hasRestarted: boolean;
  memberSince: Date;
}

export function shouldStartTour(tour: Tour, member: TourMember): boolean {
  if (!member.isEnabled || member.hasSeen) return false;
  return member.hasRestarted || member.memberSince >= new Date(`${tour.introducedOn}T00:00:00.000Z`);
}

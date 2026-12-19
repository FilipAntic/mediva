/**
 * Serbian (Latin) UI dictionary — the source of truth for shared labels.
 * Cyrillic is derived automatically (see ./index.ts); English can be added as a sibling file
 * with the same shape (`Messages` type enforces completeness).
 */
export const srLatn = {
  app: { name: "Mediva", tagline: "Softver za ordinacije i laboratorije" },
  nav: {
    dashboard: "Početna",
    calendar: "Kalendar",
    followUp: "Praćenje",
    patients: "Pacijenti",
    forms: "Obrasci",
    settings: "Podešavanja",
    account: "Moj nalog",
    logout: "Odjava",
    search: "Pretraži pacijente (ime, telefon, br. kartona)…",
    switchClinic: "Promeni ordinaciju",
  },
  appointmentStatus: {
    scheduled: "Zakazan",
    confirmed: "Potvrđen",
    arrived: "Pacijent stigao",
    in_progress: "U toku",
    completed: "Završen",
    cancelled: "Otkazan",
    no_show: "Nije došao",
  },
  /** Verb form for status-change buttons. */
  appointmentStatusAction: {
    scheduled: "Vrati u zakazane",
    confirmed: "Potvrdi",
    arrived: "Pacijent stigao",
    in_progress: "Započni",
    completed: "Završi",
    cancelled: "Otkaži termin",
    no_show: "Nije došao",
  },
  sex: { female: "Ženski", male: "Muški", unknown: "Nije navedeno" },
  consent: {
    reminders_sms: "Podsetnici putem SMS/Viber poruka",
    reminders_email: "Podsetnici putem e-maila",
    marketing: "Obaveštenja o akcijama i preventivnim pregledima",
  },
  membershipStatus: { invited: "Pozvan", active: "Aktivan", disabled: "Deaktiviran" },
  resourceKind: { chair: "Stolica", room: "Prostorija" },
  weekdays: { "1": "Ponedeljak", "2": "Utorak", "3": "Sreda", "4": "Četvrtak", "5": "Petak", "6": "Subota", "7": "Nedelja" },
  weekdaysShort: { "1": "Pon", "2": "Uto", "3": "Sre", "4": "Čet", "5": "Pet", "6": "Sub", "7": "Ned" },
  calendarView: { day: "Dan", week: "Nedelja", month: "Mesec" },
  planStatus: { active: "Aktivan", completed: "Završen", cancelled: "Otkazan" },
  planItemStatus: { planned: "Planirano", in_progress: "U toku", completed: "Završeno", postponed: "Odloženo", cancelled: "Otkazano" },
  priority: { high: "Hitno", normal: "Uobičajeno", low: "Može da sačeka" },
  visitStatus: { open: "Otvorena", closed: "Zatvorena" },
  paymentMethod: { cash: "Gotovina", card: "Kartica", transfer: "Uplata na račun", other: "Drugo" },
  expenseCategory: {
    supplies: "Stomatološki materijal", lab: "Zubna laboratorija", rent: "Zakup", salaries: "Plate i honorari",
    utilities: "Režije", equipment: "Oprema i servis", marketing: "Marketing", taxes: "Porezi i doprinosi",
    services: "Usluge (knjigovodstvo, softver…)", other: "Ostalo",
  },
  documentKind: { xray: "Rendgen snimak", photo: "Fotografija", pdf: "PDF dokument", consent: "Saglasnost", report: "Izveštaj", other: "Ostalo" },
  procedureScope: { tooth: "Zub", mouth: "Cela usta", general: "Opšte" },
  followUpKind: {
    missed_appointment: "Propušten termin",
    cancelled_appointment: "Otkazan termin",
    follow_up_due: "Kontrola po preporuci",
    incomplete_plan: "Nezavršen plan",
    recall_due: "Redovna kontrola",
    unpaid_balance: "Dugovanje",
    manual: "Ručni zadatak",
  },
  followUpStatus: { pending: "Novo", assigned: "Dodeljeno", contacted: "Kontaktiran", rescheduled: "Zakazano", completed: "Završeno", dismissed: "Odbačeno" },
  contactChannel: { phone: "Telefon", sms: "SMS", viber: "Viber", whatsapp: "WhatsApp", email: "E-mail", in_person: "Lično", other: "Drugo" },
  contactOutcome: {
    reached: "Razgovarali smo", no_answer: "Ne javlja se", left_message: "Ostavljena poruka", message_sent: "Poslata poruka",
    rescheduled: "Zakazan termin", declined: "Ne želi termin", wrong_number: "Pogrešan broj", other: "Drugo",
  },
  common: {
    save: "Sačuvaj",
    cancel: "Otkaži",
    edit: "Izmeni",
    back: "Nazad",
    yes: "Da",
    no: "Ne",
    none: "—",
    today: "Danas",
    previous: "Prethodni",
    next: "Sledeći",
    all: "Svi",
    loading: "Učitavanje…",
  },
};

type DeepString<T> = { [K in keyof T]: T[K] extends string ? string : DeepString<T[K]> };
export type Messages = DeepString<typeof srLatn>;

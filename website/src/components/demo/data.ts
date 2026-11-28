/**
 * Fictional demo dataset. Every person, phone number and record here is invented.
 * Dates are generated relative to "today" (Europe/Belgrade) so the demo always looks current.
 * All numbers shown in the demo (dashboard, charts, business answers) are computed from this data — nothing is invented
 * at render time.
 */
export type ProcedureKey = "exam" | "scaling" | "filling" | "rootCanal" | "extraction" | "crown" | "xray" | "whitening" | "control";
export type AppointmentStatus = "completed" | "noShow" | "cancelled" | "arrived" | "inProgress" | "scheduled" | "confirmed";
export type ToothState = "healthy" | "filling" | "caries" | "rootCanal" | "crown" | "missing" | "plannedFilling" | "plannedCrown";

export const PRICES: Record<ProcedureKey, number> = {
  exam: 2000, scaling: 3500, filling: 5000, rootCanal: 12000, extraction: 4000, crown: 25000, xray: 1500, whitening: 15000, control: 1500,
};
export const DURATION: Record<ProcedureKey, number> = {
  exam: 30, scaling: 45, filling: 45, rootCanal: 60, extraction: 30, crown: 60, xray: 15, whitening: 60, control: 20,
};

export const PROVIDERS = [
  { id: "p1", name: "dr Ana Kovačević", short: "A. Kovačević", color: "#38A69A" },
  { id: "p2", name: "dr Marko Petrović", short: "M. Petrović", color: "#2A5F7E" },
] as const;
export type ProviderId = (typeof PROVIDERS)[number]["id"];

export const CHAIRS = ["Stolica 1", "Stolica 2"] as const;

export interface Patient {
  id: string; first: string; last: string; recordNo: number; birthYear: number; sex: "f" | "m"; phone: string; city: string;
  allergies: string[]; conditions: string[]; medications: string[]; consentSms: boolean; consentEmail: boolean;
}

export const PATIENTS: Patient[] = [
  { id: "pt1", first: "Jelena", last: "Stanković", recordNo: 1042, birthYear: 1992, sex: "f", phone: "064 000 1042", city: "Novi Sad", allergies: ["penicillin"], conditions: [], medications: [], consentSms: true, consentEmail: true },
  { id: "pt2", first: "Milan", last: "Ilić", recordNo: 1043, birthYear: 1978, sex: "m", phone: "065 000 1043", city: "Novi Sad", allergies: [], conditions: ["hypertension"], medications: ["antihypertensive"], consentSms: true, consentEmail: false },
  { id: "pt3", first: "Nina", last: "Popović", recordNo: 1044, birthYear: 2001, sex: "f", phone: "063 000 1044", city: "Sremska Kamenica", allergies: [], conditions: [], medications: [], consentSms: true, consentEmail: true },
  { id: "pt4", first: "Stefan", last: "Marković", recordNo: 1045, birthYear: 1985, sex: "m", phone: "062 000 1045", city: "Petrovaradin", allergies: ["latex"], conditions: [], medications: [], consentSms: false, consentEmail: true },
  { id: "pt5", first: "Ivana", last: "Đorđević", recordNo: 1046, birthYear: 1969, sex: "f", phone: "064 000 1046", city: "Novi Sad", allergies: [], conditions: ["diabetes"], medications: ["metformin"], consentSms: true, consentEmail: false },
  { id: "pt6", first: "Luka", last: "Jovanović", recordNo: 1047, birthYear: 2010, sex: "m", phone: "061 000 1047", city: "Novi Sad", allergies: [], conditions: [], medications: [], consentSms: true, consentEmail: true },
  { id: "pt7", first: "Milica", last: "Nikolić", recordNo: 1048, birthYear: 1995, sex: "f", phone: "060 000 1048", city: "Futog", allergies: [], conditions: [], medications: [], consentSms: true, consentEmail: true },
  { id: "pt8", first: "Dragan", last: "Pavlović", recordNo: 1049, birthYear: 1958, sex: "m", phone: "064 000 1049", city: "Novi Sad", allergies: ["ibuprofen"], conditions: ["anticoagulant"], medications: ["anticoagulant"], consentSms: false, consentEmail: false },
  { id: "pt9", first: "Teodora", last: "Lazić", recordNo: 1050, birthYear: 1988, sex: "f", phone: "065 000 1050", city: "Novi Sad", allergies: [], conditions: [], medications: [], consentSms: true, consentEmail: true },
  { id: "pt10", first: "Nemanja", last: "Kostić", recordNo: 1051, birthYear: 1990, sex: "m", phone: "063 000 1051", city: "Veternik", allergies: [], conditions: [], medications: [], consentSms: true, consentEmail: false },
];

/** Weekly template: weekday (1=Mon … 6=Sat), time, patient, provider, chair, procedure. */
const WEEK: [number, string, string, ProviderId, 0 | 1, ProcedureKey][] = [
  [1, "08:30", "pt2", "p1", 0, "control"], [1, "09:00", "pt9", "p2", 1, "scaling"], [1, "10:00", "pt3", "p1", 0, "filling"], [1, "11:30", "pt6", "p2", 1, "exam"], [1, "13:00", "pt7", "p1", 0, "whitening"],
  [2, "09:00", "pt1", "p1", 0, "rootCanal"], [2, "10:00", "pt2", "p2", 1, "control"], [2, "11:30", "pt3", "p1", 0, "filling"], [2, "13:00", "pt4", "p2", 1, "scaling"], [2, "15:00", "pt10", "p1", 0, "exam"], [2, "16:30", "pt5", "p2", 1, "xray"],
  [3, "08:00", "pt8", "p2", 1, "extraction"], [3, "09:30", "pt7", "p1", 0, "exam"], [3, "11:00", "pt5", "p1", 0, "filling"], [3, "14:00", "pt9", "p2", 1, "control"],
  [4, "09:00", "pt6", "p1", 0, "scaling"], [4, "10:30", "pt10", "p2", 1, "filling"], [4, "12:00", "pt1", "p1", 0, "control"], [4, "16:00", "pt4", "p2", 1, "exam"],
  [5, "08:30", "pt3", "p2", 1, "control"], [5, "10:00", "pt8", "p1", 0, "exam"], [5, "11:00", "pt2", "p1", 0, "crown"], [5, "13:30", "pt7", "p2", 1, "filling"],
  [6, "09:00", "pt5", "p1", 0, "scaling"], [6, "10:30", "pt9", "p1", 0, "exam"],
];

export interface Appointment {
  id: string; date: string; time: string; patientId: string; providerId: ProviderId; chair: 0 | 1; procedure: ProcedureKey; duration: number; status: AppointmentStatus;
}
export interface Treatment { id: string; patientId: string; date: string; procedure: ProcedureKey; tooth?: number; price: number; providerId: ProviderId }
export interface Payment { id: string; patientId: string; date: string; amount: number; method: "cash" | "card" | "transfer" }
export interface FollowUp { id: string; patientId: string; kind: "missed" | "recall" | "plan" | "balance" | "dentistDate"; due: string; priority: "high" | "normal" | "low" }
export interface Activity { id: string; minutesAgo: number; kind: "signed" | "payment" | "booked" | "dictated" | "arrived"; patientId: string }

// ── Dates (ISO yyyy-mm-dd, local calendar) ─────────────────────────────────────
export function isoToday(tz = "Europe/Belgrade") {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** The demo's working day: today on weekdays, otherwise the next Monday (so the demo always shows a busy day). */
export function demoDay(iso: string) {
  const w = weekday(iso);
  return w >= 6 ? addDays(iso, 8 - w) : iso;
}
export function weekday(iso: string) {
  const w = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return w === 0 ? 7 : w;
}
export function startOfWeek(iso: string) {
  return addDays(iso, 1 - weekday(iso));
}

/** Deterministic pseudo-random (so the demo is identical on every visit for the same day). */
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

export interface DemoData {
  today: string;
  appointments: Appointment[];
  treatments: Treatment[];
  payments: Payment[];
  followUps: FollowUp[];
  activity: Activity[];
  teeth: Record<number, ToothState>;
}

/** Build the whole dataset for a given "today". Past weeks repeat the template (with a few no-shows). */
export function buildDemo(today: string): DemoData {
  const rand = seeded(42);
  const appointments: Appointment[] = [];
  const weekStart = startOfWeek(today);
  for (let w = -5; w <= 2; w++) {
    for (const [wd, time, patientId, providerId, chair, procedure] of WEEK) {
      const date = addDays(weekStart, w * 7 + wd - 1);
      let status: AppointmentStatus;
      if (date < today) status = rand() < 0.08 ? "noShow" : rand() < 0.05 ? "cancelled" : "completed";
      else if (date > today) status = rand() < 0.5 ? "confirmed" : "scheduled";
      else status = time < "10:00" ? "completed" : time < "11:00" ? "inProgress" : time < "12:00" ? "arrived" : "scheduled";
      appointments.push({ id: `a${appointments.length + 1}`, date, time, patientId, providerId, chair, procedure, duration: DURATION[procedure], status });
    }
  }
  const treatments: Treatment[] = appointments
    .filter((a) => a.status === "completed")
    .map((a, i) => ({ id: `t${i + 1}`, patientId: a.patientId, date: a.date, procedure: a.procedure, price: PRICES[a.procedure], providerId: a.providerId, tooth: a.procedure === "filling" ? [16, 24, 36, 46, 15][i % 5] : undefined }));
  // Most treatments are paid on the same day; a few remain open (receivables).
  const payments: Payment[] = treatments
    .filter((t, i) => !(t.patientId === "pt2" && t.procedure === "crown") && i % 9 !== 4)
    .map((t, i) => ({ id: `pay${i + 1}`, patientId: t.patientId, date: t.date, amount: t.price, method: (["card", "cash", "card", "transfer"] as const)[i % 4] }));
  const followUps: FollowUp[] = [
    { id: "f1", patientId: "pt4", kind: "missed", due: addDays(today, -1), priority: "high" },
    { id: "f2", patientId: "pt1", kind: "dentistDate", due: addDays(today, 5), priority: "normal" },
    { id: "f3", patientId: "pt8", kind: "plan", due: today, priority: "normal" },
    { id: "f4", patientId: "pt5", kind: "recall", due: addDays(today, -10), priority: "low" },
    { id: "f5", patientId: "pt2", kind: "balance", due: today, priority: "normal" },
  ];
  const activity: Activity[] = [
    { id: "ac1", minutesAgo: 6, kind: "signed", patientId: "pt1" },
    { id: "ac2", minutesAgo: 14, kind: "dictated", patientId: "pt1" },
    { id: "ac3", minutesAgo: 31, kind: "payment", patientId: "pt2" },
    { id: "ac4", minutesAgo: 48, kind: "arrived", patientId: "pt3" },
    { id: "ac5", minutesAgo: 75, kind: "booked", patientId: "pt7" },
  ];
  const teeth: Record<number, ToothState> = { 16: "filling", 26: "crown", 36: "rootCanal", 46: "filling", 24: "caries", 25: "plannedFilling", 37: "plannedCrown", 48: "missing", 11: "filling" };
  return { today, appointments, treatments, payments, followUps, activity, teeth };
}

export const patientById = (id: string) => PATIENTS.find((p) => p.id === id)!;
export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id)!;

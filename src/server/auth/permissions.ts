import type { TenantVertical } from "@prisma/client";
/**
 * Permission catalog. Permissions are enforced on the server (see `assertPermission`).
 * Only permissions for implemented features are listed; later phases add
 * clinical.*, finance.*, etc. together with a data migration for existing system roles.
 */
export const PERMISSIONS = {
  "clinic.settings.manage": { group: "clinic", label: "Podešavanja ordinacije" },
  "staff.manage": { group: "clinic", label: "Zaposleni, uloge i dozvole" },
  "audit.read": { group: "clinic", label: "Pregled dnevnika aktivnosti" },
  "schedule.configure": { group: "schedule", label: "Podešavanje kalendara (doktori, stolice, vrste termina)" },
  "appointments.read": { group: "schedule", label: "Pregled termina" },
  "appointments.write": { group: "schedule", label: "Zakazivanje i izmena termina" },
  "patients.read": { group: "patients", label: "Pregled pacijenata (lični i kontakt podaci)" },
  "patients.write": { group: "patients", label: "Unos i izmena pacijenata" },
  "patients.medical.read": { group: "patients", label: "Pregled anamneze (alergije, terapija, bolesti)" },
  "patients.medical.write": { group: "patients", label: "Izmena anamneze" },
  "clinical.read": { group: "clinical", label: "Pregled kartona: zubni status, posete, beleške, planovi terapije" },
  "clinical.write": { group: "clinical", label: "Unos nalaza, poseta, nacrta beleški i planova terapije" },
  "clinical.sign": { group: "clinical", label: "Potpisivanje (odobravanje) kliničkih beleški" },
  "documents.read": { group: "clinical", label: "Pregled dokumenata i snimaka" },
  "documents.write": { group: "clinical", label: "Otpremanje i arhiviranje dokumenata" },
  "finance.read": { group: "finance", label: "Pregled finansija pacijenta (usluge, uplate, saldo)" },
  "finance.write": { group: "finance", label: "Evidentiranje i storniranje uplata" },
  "catalog.configure": { group: "clinic", label: "Cenovnik i katalog procedura" },
  "followup.read": { group: "followup", label: "Pregled zadataka praćenja pacijenata" },
  "followup.manage": { group: "followup", label: "Rad na zadacima praćenja (kontakt, dodela, zatvaranje)" },
  "expenses.read": { group: "business", label: "Pregled troškova ordinacije" },
  "expenses.write": { group: "business", label: "Unos i storniranje troškova" },
  "reports.read": { group: "business", label: "Poslovni izveštaji i izvoz (prihodi, troškovi, potraživanja)" },
  "lab.read": { group: "laboratory", label: "Pregled protokola, analiza i nalaza" },
  "lab.write": { group: "laboratory", label: "Novi protokol, unos rezultata, storno" },
  "lab.catalog": { group: "laboratory", label: "Šifarnici: analize i cene, bakterije, antibiotici, komentari" },
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const PERMISSION_GROUPS: Record<string, string> = {
  clinic: "Ordinacija",
  schedule: "Kalendar",
  patients: "Pacijenti",
  clinical: "Klinički podaci",
  finance: "Finansije",
  followup: "Praćenje pacijenata",
  business: "Poslovanje",
  laboratory: "Laboratorija",
};

export function isPermission(value: string): value is Permission {
  return Object.prototype.hasOwnProperty.call(PERMISSIONS, value);
}

export type SystemRoleKey = "owner" | "admin" | "dentist" | "assistant" | "lab_technician" | "receptionist" | "accountant";

/** Which system roles a new institution of each kind gets. */
export const SYSTEM_ROLES_BY_VERTICAL: Record<TenantVertical, readonly SystemRoleKey[]> = {
  dental: ["owner", "admin", "dentist", "assistant", "receptionist", "accountant"],
  laboratory: ["owner", "admin", "lab_technician", "receptionist", "accountant"],
  medical: ["owner", "admin", "receptionist", "accountant"],
  physiotherapy: ["owner", "admin", "receptionist", "accountant"],
};

/**
 * Default roles created for each new clinic. Clinics can edit them (except the owner's
 * staff-management permission, which protects against lock-out) and add custom roles.
 */
export const SYSTEM_ROLE_TEMPLATES: Record<SystemRoleKey, { name: string; description: string; permissions: Permission[] }> = {
  owner: {
    name: "Vlasnik",
    description: "Pun pristup ordinaciji, zaposlenima i podešavanjima.",
    permissions: ALL_PERMISSIONS,
  },
  admin: {
    name: "Administrator",
    description: "Upravljanje ordinacijom, zaposlenima, kalendarom i finansijama. Bez kliničkih beleški.",
    permissions: ALL_PERMISSIONS.filter((p) => !p.startsWith("clinical.")),
  },
  dentist: {
    name: "Stomatolog",
    description: "Rad sa pacijentima, anamnezom i terminima.",
    permissions: [
      "patients.read", "patients.write", "patients.medical.read", "patients.medical.write", "appointments.read", "appointments.write",
      "clinical.read", "clinical.write", "clinical.sign", "documents.read", "documents.write", "finance.read",
      "followup.read",
    ],
  },
  assistant: {
    name: "Stomatološka sestra / asistent",
    description: "Pomoć u radu: pregled pacijenata i anamneze, termini.",
    permissions: [
      "patients.read", "patients.medical.read", "appointments.read", "appointments.write",
      "clinical.read", "clinical.write", "documents.read", "documents.write",
      "followup.read", "followup.manage",
    ],
  },
  lab_technician: {
    name: "Laboratorijski tehničar",
    description: "Protokoli, unos rezultata i nalazi.",
    permissions: ["patients.read", "patients.write", "lab.read", "lab.write", "documents.read", "documents.write", "finance.read"],
  },
  receptionist: {
    name: "Recepcija",
    description: "Zakazivanje, kontakt podaci i naplata. Bez pristupa medicinskim podacima.",
    permissions: [
      "patients.read", "patients.write", "appointments.read", "appointments.write", "finance.read", "finance.write",
      "followup.read", "followup.manage", "lab.read", "lab.write",
    ],
  },
  accountant: {
    name: "Knjigovođa",
    description: "Finansijski podaci. Bez pristupa medicinskim podacima.",
    permissions: ["patients.read", "finance.read", "finance.write", "followup.read", "expenses.read", "expenses.write", "reports.read", "lab.read"],
  },
};

/** Permissions the owner role must always keep (lock-out protection). */
export const OWNER_LOCKED_PERMISSIONS: Permission[] = ["staff.manage"];

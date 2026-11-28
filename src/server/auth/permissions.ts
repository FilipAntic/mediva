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
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const PERMISSION_GROUPS: Record<string, string> = {
  clinic: "Ordinacija",
  schedule: "Kalendar",
  patients: "Pacijenti",
};

export function isPermission(value: string): value is Permission {
  return Object.prototype.hasOwnProperty.call(PERMISSIONS, value);
}

export type SystemRoleKey = "owner" | "admin" | "dentist" | "assistant" | "receptionist" | "accountant";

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
    description: "Upravljanje ordinacijom, zaposlenima i kalendarom.",
    permissions: ALL_PERMISSIONS,
  },
  dentist: {
    name: "Stomatolog",
    description: "Rad sa pacijentima, anamnezom i terminima.",
    permissions: ["patients.read", "patients.write", "patients.medical.read", "patients.medical.write", "appointments.read", "appointments.write"],
  },
  assistant: {
    name: "Stomatološka sestra / asistent",
    description: "Pomoć u radu: pregled pacijenata i anamneze, termini.",
    permissions: ["patients.read", "patients.medical.read", "appointments.read", "appointments.write"],
  },
  receptionist: {
    name: "Recepcija",
    description: "Zakazivanje i kontakt podaci pacijenata. Bez pristupa medicinskim podacima.",
    permissions: ["patients.read", "patients.write", "appointments.read", "appointments.write"],
  },
  accountant: {
    name: "Knjigovođa",
    description: "Finansijski podaci (od faze 5). Bez pristupa medicinskim podacima.",
    permissions: ["patients.read"],
  },
};

/** Permissions the owner role must always keep (lock-out protection). */
export const OWNER_LOCKED_PERMISSIONS: Permission[] = ["staff.manage"];

import type { TenantVertical } from "@prisma/client";
import type { Permission } from "./auth/permissions";

/**
 * Optional product modules. Core features (patients, anamnesis, calendar, staff, settings, price list)
 * are always on. A module is effective only when the platform made it AVAILABLE (plan / contract)
 * AND the clinic owner ENABLED it. Turning a module off hides and blocks it; data is never deleted.
 *
 * A module exists only for the verticals it lists (a laboratory never sees the odontogram, a dental clinic never
 * sees lab protocols); outside its verticals it is treated as not available.
 *
 * Enforcement is in one place: `resolveTenantContext` removes the permissions of inactive modules,
 * so every server-side `assertPermission` and every UI `can()` follows automatically.
 */
export const MODULES = {
  clinical: {
    label: "Karton i terapije",
    verticals: ["dental"],
    description: "Zubni status, planovi terapije, posete i kliničke beleške.",
    permissions: ["clinical.read", "clinical.write", "clinical.sign"],
    requires: [],
    defaultAvailable: true,
    defaultEnabled: true,
  },
  documents: {
    label: "Dokumenti i snimci",
    verticals: ["dental", "laboratory"],
    description: "Otpremanje snimaka, nalaza i saglasnosti.",
    permissions: ["documents.read", "documents.write"],
    requires: [],
    defaultAvailable: true,
    defaultEnabled: true,
  },
  finance: {
    label: "Finansije pacijenata",
    verticals: ["dental", "laboratory"],
    description: "Usluge, uplate i saldo pacijenta.",
    permissions: ["finance.read", "finance.write"],
    requires: [],
    defaultAvailable: true,
    defaultEnabled: true,
  },
  followup: {
    label: "Praćenje pacijenata",
    verticals: ["dental"],
    description: "Automatski zadaci: propušteni termini, kontrole, nezavršene terapije, dugovanja.",
    permissions: ["followup.read", "followup.manage"],
    requires: [],
    defaultAvailable: true,
    defaultEnabled: true,
  },
  business: {
    label: "Poslovanje",
    verticals: ["dental", "laboratory"],
    description: "Troškovi, poslovni izveštaji (prihodi, potraživanja, rezultat) i izvoz za knjigovođu.",
    permissions: ["expenses.read", "expenses.write", "reports.read"],
    requires: ["finance"],
    defaultAvailable: true,
    defaultEnabled: true,
  },
  website: {
    label: "Sajt ordinacije",
    verticals: ["dental"],
    description: "Javni sajt ordinacije napravljen od podataka iz aplikacije, sa zahtevima za termin.",
    permissions: [],
    requires: [],
    defaultAvailable: true,
    defaultEnabled: true,
  },
  ai_dictation: {
    label: "AI diktiranje",
    verticals: ["dental"],
    description: "Diktiranje kliničke beleške; AI predlaže strukturisan nacrt koji doktor proverava i potpisuje.",
    permissions: [],
    requires: ["clinical"],
    defaultAvailable: true,
    // The owner turns it on separately (Podešavanja → Ordinacija) after confirming data-processing terms.
    defaultEnabled: true,
  },
  whatsapp_reminders: {
    label: "WhatsApp podsetnici",
    verticals: ["dental"],
    description: "Dan pre termina pacijent dobija podsetnik na WhatsApp, ako je dao saglasnost za podsetnike.",
    permissions: [],
    requires: [],
    // Every message costs money and goes through Meta: only clinics the platform approves get it, and the owner
    // then switches it on after confirming that patients agreed to reminders.
    defaultAvailable: false,
    defaultEnabled: false,
  },
  laboratory: {
    label: "Laboratorija",
    verticals: ["laboratory"],
    description: "Protokoli, analize i antibiogram, nalazi i knjiga protokola.",
    permissions: ["lab.read", "lab.write", "lab.catalog"],
    requires: [],
    defaultAvailable: true,
    defaultEnabled: true,
  },
} as const satisfies Record<string, {
  label: string;
  verticals: readonly TenantVertical[];
  description: string;
  permissions: readonly Permission[];
  requires: readonly string[];
  defaultAvailable: boolean;
  defaultEnabled: boolean;
}>;

export type ModuleKey = keyof typeof MODULES;
export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];

export function isModuleKey(v: string): v is ModuleKey {
  return Object.prototype.hasOwnProperty.call(MODULES, v);
}

export const VERTICAL_LABELS: Record<TenantVertical, string> = {
  dental: "stomatološka ordinacija",
  laboratory: "laboratorija",
  medical: "poliklinika",
  physiotherapy: "fizioterapija",
};

export function isModuleForVertical(module: ModuleKey, vertical: TenantVertical): boolean {
  return (MODULES[module].verticals as readonly TenantVertical[]).includes(vertical);
}

export interface ModuleState {
  module: ModuleKey;
  available: boolean;
  enabled: boolean;
  /** Included in the clinic's subscription plan. */
  entitled: boolean;
  /** available && enabled && entitled && all required modules active */
  active: boolean;
  /** Would be active, but the plan does not include it (shown with an upgrade prompt; existing data stays readable). */
  lockedByPlan: boolean;
}

/**
 * Combine stored rows with catalog defaults (a module added later gets its defaults) and the plan.
 * `entitled` = modules of the clinic's plan; omitted → treated as all entitled (platform overviews).
 */
export function moduleStates(
  vertical: TenantVertical,
  rows: { module: string; available: boolean; enabled: boolean }[],
  entitled?: ReadonlySet<ModuleKey>,
): ModuleState[] {
  const byKey = new Map(rows.filter((r) => isModuleKey(r.module)).map((r) => [r.module as ModuleKey, r]));
  const base = MODULE_KEYS.map((module) => {
    const r = byKey.get(module);
    const available = isModuleForVertical(module, vertical) && (r?.available ?? MODULES[module].defaultAvailable);
    const enabled = r?.enabled ?? MODULES[module].defaultEnabled;
    const isEntitled = entitled ? entitled.has(module) : true;
    return { module, available, enabled, entitled: isEntitled, active: available && enabled && isEntitled };
  });
  const activeSet = new Set(base.filter((m) => m.active).map((m) => m.module));
  return base.map((m) => ({
    ...m,
    active: m.active && MODULES[m.module].requires.every((req) => activeSet.has(req as ModuleKey)),
    lockedByPlan: m.available && m.enabled && !m.entitled,
  }));
}

export function activeModules(
  vertical: TenantVertical,
  rows: { module: string; available: boolean; enabled: boolean }[],
  entitled?: ReadonlySet<ModuleKey>,
): Set<ModuleKey> {
  return new Set(moduleStates(vertical, rows, entitled).filter((m) => m.active).map((m) => m.module));
}

/**
 * Permissions that belong to modules which are NOT active. `keep` = permissions that stay even so
 * (read access to records of modules that only the plan blocks).
 */
export function blockedPermissions(active: ReadonlySet<ModuleKey>, keep: ReadonlySet<Permission> = new Set()): Set<Permission> {
  const out = new Set<Permission>();
  for (const k of MODULE_KEYS) if (!active.has(k)) for (const p of MODULES[k].permissions) if (!keep.has(p)) out.add(p);
  return out;
}

/** Which module (if any) a permission belongs to. */
export function moduleOfPermission(p: Permission): ModuleKey | null {
  for (const k of MODULE_KEYS) if ((MODULES[k].permissions as readonly Permission[]).includes(p)) return k;
  return null;
}

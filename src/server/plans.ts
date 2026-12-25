import type { TenantVertical } from "@prisma/client";
import type { Permission } from "./auth/permissions";
import { MODULE_KEYS, isModuleKey, type ModuleKey } from "./modules";

/**
 * Plan catalog — the ONLY place where plans, prices, limits and included modules are defined.
 * Change a number here and enforcement, the in-app plan page and the platform admin follow.
 * (The public website has its own copy for marketing text: website/src/content/plans.ts — keep in sync.)
 *
 * Commercial terms are hypotheses (owner decision pending): prices, VAT, quotas and billing are NOT final.
 *
 * Rules:
 * - Core features (patients, anamnesis, calendar, staff, settings, price list) are in every plan.
 * - A plan lists modules for every kind of institution; each one gets only those that exist for it (see modules.ts).
 * - Limits only block NEW usage. Existing data always stays readable; nothing is deleted or hidden.
 * - `null` limit = no plan limit (fair use). Cost-generating resources (storage, AI) always have a number.
 */
export type PlanKey = "free" | "pro" | "business";
export const PLAN_KEYS: PlanKey[] = ["free", "pro", "business"];
export const DEFAULT_PLAN: PlanKey = "free";

export type LimitKey = "users" | "dentists" | "patients" | "locations" | "storageMb" | "aiMinutesPerMonth" | "sitePhotos";
export const LIMIT_KEYS: LimitKey[] = ["users", "dentists", "patients", "locations", "storageMb", "aiMinutesPerMonth", "sitePhotos"];
/**
 * Result e-mails a laboratory may send in 24 hours; null = no limit. Anyone can open a Free account, so this keeps
 * Mediva's sender address from being used for spam. Pro is activated by hand, after talking to the laboratory.
 */
export const LAB_RESULT_EMAILS_PER_DAY: Record<PlanKey, number | null> = { free: 20, pro: null, business: null };

/** Limits that mean something only in a dental clinic; other institutions never see them. */
const DENTAL_LIMIT_KEYS: ReadonlySet<LimitKey> = new Set(["dentists", "aiMinutesPerMonth", "sitePhotos"]);

export function limitKeysFor(vertical: TenantVertical): LimitKey[] {
  return vertical === "dental" ? LIMIT_KEYS : LIMIT_KEYS.filter((k) => !DENTAL_LIMIT_KEYS.has(k));
}

export type Limits = Record<LimitKey, number | null>;

export interface PlanDef {
  key: PlanKey;
  name: string;
  /** EUR per clinic per month, before VAT treatment is decided. null = custom pricing. */
  priceMonthlyEur: number | null;
  modules: readonly ModuleKey[];
  limits: Limits;
}

export const PLANS: Record<PlanKey, PlanDef> = {
  free: {
    key: "free",
    name: "Free",
    priceMonthlyEur: 0,
    // Full basic workflow. Dental: calendar, visits, odontogram, treatment plans, signed notes, documents.
    // Laboratory: protocols, results, reports and catalogs (amounts and payments start with Pro).
    // WhatsApp reminders are in every plan: the platform decides per clinic (MODULES.whatsapp_reminders).
    modules: ["clinical", "documents", "laboratory", "whatsapp_reminders"],
    limits: { users: 2, dentists: 1, patients: 100, locations: 1, storageMb: 250, aiMinutesPerMonth: 0, sitePhotos: 0 },
  },
  pro: {
    key: "pro",
    name: "Pro",
    priceMonthlyEur: 20,
    modules: ["clinical", "documents", "finance", "followup", "business", "ai_dictation", "website", "laboratory", "whatsapp_reminders"],
    // aiMinutesPerMonth must be checked against the real speech-to-text + extraction cost before launch.
    limits: { users: 10, dentists: 3, patients: null, locations: 1, storageMb: 10_240, aiMinutesPerMonth: 300, sitePhotos: 12 },
  },
  business: {
    key: "business",
    name: "Business",
    priceMonthlyEur: null,
    modules: MODULE_KEYS,
    limits: { users: null, dentists: null, patients: null, locations: null, storageMb: 51_200, aiMinutesPerMonth: 1_000, sitePhotos: 30 },
  },
};

export const LIMIT_LABELS: Record<LimitKey, string> = {
  users: "Članovi tima",
  dentists: "Stomatolozi",
  patients: "Aktivni pacijenti",
  locations: "Lokacije",
  storageMb: "Prostor za dokumente",
  aiMinutesPerMonth: "AI diktiranje mesečno",
  sitePhotos: "Fotografije na sajtu",
};

/**
 * When a module is not in the clinic's plan, these READ permissions stay, so records created earlier
 * (e.g. on Pro before a downgrade) remain visible. Writing is blocked. Computed views (reports) are not kept.
 */
export const RETAINED_READS: Partial<Record<ModuleKey, readonly Permission[]>> = {
  clinical: ["clinical.read"],
  documents: ["documents.read"],
  finance: ["finance.read"],
  followup: ["followup.read"],
  business: ["expenses.read"],
  laboratory: ["lab.read"],
};

export interface SubscriptionLike {
  plan: PlanKey;
  status: "active" | "past_due" | "cancelled";
  currentPeriodEnd: Date | null;
  graceUntil: Date | null;
  overrides?: unknown;
}

/**
 * The plan that applies right now. A cancelled plan stays until the end of the paid period, a past-due plan
 * until the end of the grace period; after that the clinic falls back to Free (its data stays).
 */
export function effectivePlan(sub: SubscriptionLike | null | undefined, now = new Date()): PlanKey {
  if (!sub) return DEFAULT_PLAN;
  if (sub.status === "active") return sub.plan;
  if (sub.status === "past_due") return sub.graceUntil && now < sub.graceUntil ? sub.plan : DEFAULT_PLAN;
  return sub.currentPeriodEnd && now < sub.currentPeriodEnd ? sub.plan : DEFAULT_PLAN;
}

export interface Entitlements {
  plan: PlanKey;
  modules: Set<ModuleKey>;
  limits: Limits;
}

/** Plan defaults + validated per-clinic overrides ({"limits": {...}, "modules": [...]}) for custom deals. */
export function entitlementsFor(plan: PlanKey, overrides?: unknown): Entitlements {
  const base = PLANS[plan];
  const limits: Limits = { ...base.limits };
  const modules = new Set<ModuleKey>(base.modules);
  if (overrides && typeof overrides === "object") {
    const o = overrides as { limits?: Record<string, unknown>; modules?: unknown };
    for (const k of LIMIT_KEYS) {
      const v = o.limits?.[k];
      if (v === null || (typeof v === "number" && Number.isInteger(v) && v >= 0)) limits[k] = v;
    }
    if (Array.isArray(o.modules)) for (const m of o.modules) if (typeof m === "string" && isModuleKey(m)) modules.add(m);
  }
  return { plan, modules, limits };
}

export function subscriptionEntitlements(sub: SubscriptionLike | null | undefined, now = new Date()): Entitlements {
  const plan = effectivePlan(sub, now);
  // Overrides belong to the paid arrangement; they don't survive a lapse to Free.
  return entitlementsFor(plan, sub && plan === sub.plan ? sub.overrides : undefined);
}

/** The cheapest plan that includes a module (for upgrade prompts). */
export function planForModule(module: ModuleKey): PlanKey {
  return PLAN_KEYS.find((k) => PLANS[k].modules.includes(module)) ?? "business";
}

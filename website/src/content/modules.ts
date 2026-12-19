/**
 * Product modules shown on the website. STATUS IS THE SOURCE OF TRUTH for marketing claims and must match the
 * clinic app (see docs/website/01-audit-and-plan.md). Never mark a module "available" before it ships.
 * Every available module needs a card on the features page (checked by tests/modules.test.ts).
 * Visitor-facing text lives in messages/{locale}.json under modules.<key>.
 */
export type ModuleStatus = "available" | "in_development" | "planned";

export type ModuleKey =
  | "clinic"
  | "patients"
  | "scheduling"
  | "dental"
  | "voice"
  | "followup"
  | "finance"
  | "reports"
  | "communication"
  | "insightsAi"
  | "inventory"
  | "portal"
  | "receptionist"
  | "googleCalendar"
  | "websiteBuilder"
  | "guide"
  | "forms"
  | "laboratory";

export interface ProductModule {
  key: ModuleKey;
  status: ModuleStatus;
  /** Feature detail page (only for available modules with enough substance for a real page). */
  feature?: FeatureKey;
  icon: IconName;
}

export type IconName =
  | "building" | "users" | "calendar" | "tooth" | "mic" | "listChecks" | "wallet" | "chart" | "message"
  | "sparkles" | "package" | "userCircle" | "phone" | "globe" | "compass" | "flask" | "fileText";

export const MODULES: ProductModule[] = [
  { key: "clinic", status: "available", feature: "clinicAdministration", icon: "building" },
  { key: "patients", status: "available", feature: "patientRecords", icon: "users" },
  { key: "scheduling", status: "available", feature: "scheduling", icon: "calendar" },
  { key: "dental", status: "available", feature: "dentalChart", icon: "tooth" },
  { key: "voice", status: "available", feature: "voiceDocumentation", icon: "mic" },
  { key: "followup", status: "available", feature: "followUp", icon: "listChecks" },
  { key: "finance", status: "available", feature: "financeReports", icon: "wallet" },
  { key: "reports", status: "available", feature: "financeReports", icon: "chart" },
  { key: "googleCalendar", status: "available", feature: "scheduling", icon: "calendar" },
  { key: "websiteBuilder", status: "available", icon: "globe" },
  { key: "guide", status: "available", icon: "compass" },
  { key: "forms", status: "available", icon: "fileText" },
  { key: "laboratory", status: "available", icon: "flask" },
  { key: "communication", status: "in_development", icon: "message" },
  { key: "insightsAi", status: "planned", icon: "sparkles" },
  { key: "inventory", status: "planned", icon: "package" },
  { key: "portal", status: "planned", icon: "userCircle" },
  { key: "receptionist", status: "planned", icon: "phone" },
];

/**
 * Feature landing pages (SEO): one page per search intent, localized slugs.
 * Keyword targets are documented in docs/website/02-seo-strategy.md.
 */
export type FeatureKey =
  | "patientRecords"
  | "scheduling"
  | "dentalChart"
  | "voiceDocumentation"
  | "followUp"
  | "financeReports"
  | "clinicAdministration";

export const FEATURES: { key: FeatureKey; slug: { sr: string; en: string }; icon: IconName; demo?: DemoSection }[] = [
  { key: "dentalChart", slug: { sr: "digitalni-stomatoloski-karton", en: "dental-charting" }, icon: "tooth", demo: "odontogram" },
  { key: "voiceDocumentation", slug: { sr: "ai-glasovno-diktiranje", en: "ai-voice-documentation" }, icon: "mic", demo: "voice" },
  { key: "scheduling", slug: { sr: "zakazivanje-pacijenata", en: "appointment-scheduling" }, icon: "calendar", demo: "calendar" },
  { key: "patientRecords", slug: { sr: "evidencija-pacijenata", en: "patient-records" }, icon: "users", demo: "patient" },
  { key: "followUp", slug: { sr: "pracenje-pacijenata", en: "patient-follow-up" }, icon: "listChecks", demo: "dashboard" },
  { key: "financeReports", slug: { sr: "naplata-i-izvestaji", en: "billing-and-reports" }, icon: "wallet", demo: "insights" },
  { key: "clinicAdministration", slug: { sr: "administracija-ordinacije", en: "clinic-administration" }, icon: "building" },
];

export type DemoSection = "dashboard" | "calendar" | "patient" | "odontogram" | "voice" | "insights";

export function featureBySlug(locale: "sr" | "en", slug: string) {
  return FEATURES.find((f) => f.slug[locale] === slug) ?? null;
}

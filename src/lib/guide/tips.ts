import type { Permission } from "@/server/auth/permissions";

/** At least this long between two tips, after a closed news item, and before a new member's first tip. */
export const MIN_DAYS_BETWEEN_TIPS = 10;
/** Enough appointments to say that the clinic really works in Mediva but skips a feature. */
export const ACTIVE_CLINIC_APPOINTMENTS = 20;
const DAY_MS = 86_400_000;

/** What the clinic and this member already use. Counts and switches only, no patient data. */
export interface FeatureUsage {
  appointmentCount: number;
  treatmentPlanCount: number;
  followUpContactCount: number;
  canConnectGoogleCalendar: boolean;
  hasSiteModule: boolean;
  isSitePublished: boolean;
  hasDictationModule: boolean;
  isDictationEnabled: boolean;
  hasMemberDictated: boolean;
}

export interface Tip {
  /** Stored once shown, so never rename it: "tip.<name>". */
  key: `tip.${string}`;
  title: string;
  body: string;
  href: string;
  permission: Permission;
  isUnused: (usage: FeatureUsage) => boolean;
}

/** In the order in which they are offered. */
export const TIPS: readonly Tip[] = [
  {
    key: "tip.treatment-plans",
    title: "Napravite plan terapije sa cenom",
    body: "U kartonu pacijenta, u delu Plan terapije, sastavite plan po zubima. Cene se sabiraju same, a plan možete odštampati za pacijenta.",
    href: "/patients",
    permission: "clinical.write",
    isUnused: (usage) => usage.appointmentCount >= ACTIVE_CLINIC_APPOINTMENTS && usage.treatmentPlanCount === 0,
  },
  {
    key: "tip.google-calendar",
    title: "Vaši termini i u Google Kalendaru",
    body: "Povežite svoj Google nalog na stranici Kalendar i termine ćete videti i na telefonu, bez otvaranja Medive.",
    href: "/calendar",
    permission: "appointments.read",
    isUnused: (usage) => usage.canConnectGoogleCalendar,
  },
  {
    key: "tip.clinic-site",
    title: "Objavite sajt svoje ordinacije",
    body: "Sajt se puni podacima koje već imate u Medivi: radno vreme, cenovnik i doktori. Pacijenti preko njega mogu da pošalju zahtev za termin.",
    href: "/settings/site",
    permission: "clinic.settings.manage",
    isUnused: (usage) => usage.hasSiteModule && !usage.isSitePublished,
  },
  {
    key: "tip.follow-up",
    title: "Pozovite pacijente kojima je vreme za kontrolu",
    body: "Praćenje samo pravi listu pacijenata koje treba kontaktirati. Posle poziva zabeležite ishod i zadatak je rešen.",
    href: "/follow-up",
    permission: "followup.manage",
    isUnused: (usage) => usage.appointmentCount >= ACTIVE_CLINIC_APPOINTMENTS && usage.followUpContactCount === 0,
  },
  // AI dictation has two versions: for whoever can switch it on, and for doctors once it is on.
  {
    key: "tip.ai-dictation-setup",
    title: "Uključite AI diktiranje",
    body: "Izdiktirajte nalaz, a Mediva popunjava polja beleške. Vi je pregledate i potpišete. Uključuje se u podešavanjima ordinacije.",
    href: "/settings/clinic",
    permission: "clinic.settings.manage",
    isUnused: (usage) => usage.hasDictationModule && !usage.isDictationEnabled,
  },
  {
    key: "tip.ai-dictation",
    title: "Izdiktirajte belešku umesto da je kucate",
    body: "Otvorite posetu u kartonu pacijenta i izdiktirajte nalaz. Mediva popunjava polja beleške, a vi je pregledate i potpišete.",
    href: "/patients",
    permission: "clinical.write",
    isUnused: (usage) => usage.hasDictationModule && usage.isDictationEnabled && !usage.hasMemberDictated,
  },
];

/** A tour, tip or news item this member has seen. */
export interface SeenItem {
  itemKey: string;
  seenAt: Date;
  closedAt: Date | null;
}

const isTip = (item: SeenItem) => item.itemKey.startsWith("tip.");
const isNews = (item: SeenItem) => item.itemKey.startsWith("news.");

/** The tip that was shown and not closed yet. */
export function findOpenTipKey(seenItems: readonly SeenItem[]): string | null {
  return seenItems.find((item) => isTip(item) && item.closedAt === null)?.itemKey ?? null;
}

export function isNewTipDue(seenItems: readonly SeenItem[], memberSince: Date, now: Date): boolean {
  const interruptions = seenItems.filter((item) => isTip(item) || isNews(item)).map((item) => (item.closedAt ?? item.seenAt).getTime());
  const lastInterruption = Math.max(memberSince.getTime(), ...interruptions);
  return now.getTime() - lastInterruption >= MIN_DAYS_BETWEEN_TIPS * DAY_MS;
}

export interface TipInput {
  seenItems: readonly SeenItem[];
  memberSince: Date;
  permissions: ReadonlySet<Permission>;
  usage: FeatureUsage;
  now: Date;
}

/** The open tip while it still applies; otherwise, when a new one is due, the first that was never shown. */
export function selectTip(input: TipInput, tips: readonly Tip[] = TIPS): Tip | null {
  const applicable = tips.filter((tip) => input.permissions.has(tip.permission) && tip.isUnused(input.usage));
  const openTipKey = findOpenTipKey(input.seenItems);
  const openTip = applicable.find((tip) => tip.key === openTipKey);
  if (openTip) return openTip;
  if (!isNewTipDue(input.seenItems, input.memberSince, input.now)) return null;
  const seenKeys = new Set(input.seenItems.map((item) => item.itemKey));
  return applicable.find((tip) => !seenKeys.has(tip.key)) ?? null;
}

import type { TenantVertical } from "@prisma/client";
import type { Permission } from "@/server/auth/permissions";

/** `dentalOnly`: settings of dental features (website, chairs and appointment types, dental price list). */
export const SETTINGS_TABS: { href: string; label: string; permission: Permission; dentalOnly?: boolean }[] = [
  { href: "/settings/clinic", label: "Ordinacija", permission: "clinic.settings.manage" },
  { href: "/settings/locations", label: "Lokacije", permission: "clinic.settings.manage" },
  { href: "/settings/modules", label: "Moduli", permission: "clinic.settings.manage" },
  { href: "/settings/plan", label: "Paket", permission: "clinic.settings.manage" },
  { href: "/settings/site", label: "Sajt ordinacije", permission: "clinic.settings.manage", dentalOnly: true },
  { href: "/settings/staff", label: "Zaposleni", permission: "staff.manage" },
  { href: "/settings/roles", label: "Uloge i dozvole", permission: "staff.manage" },
  { href: "/settings/schedule", label: "Kalendar", permission: "schedule.configure", dentalOnly: true },
  { href: "/settings/catalog", label: "Cenovnik", permission: "catalog.configure", dentalOnly: true },
  { href: "/settings/audit", label: "Dnevnik aktivnosti", permission: "audit.read" },
];

/** Settings tabs for this kind of institution; a laboratory names its first tab "Ustanova". */
export function settingsTabsFor(vertical: TenantVertical) {
  return SETTINGS_TABS
    .filter((t) => vertical === "dental" || !t.dentalOnly)
    .map((t) => (vertical !== "dental" && t.href === "/settings/clinic" ? { ...t, label: "Ustanova" } : t));
}

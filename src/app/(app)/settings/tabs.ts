import type { Permission } from "@/server/auth/permissions";

export const SETTINGS_TABS: { href: string; label: string; permission: Permission }[] = [
  { href: "/settings/clinic", label: "Ordinacija", permission: "clinic.settings.manage" },
  { href: "/settings/locations", label: "Lokacije", permission: "clinic.settings.manage" },
  { href: "/settings/modules", label: "Moduli", permission: "clinic.settings.manage" },
  { href: "/settings/plan", label: "Paket", permission: "clinic.settings.manage" },
  { href: "/settings/site", label: "Sajt ordinacije", permission: "clinic.settings.manage" },
  { href: "/settings/staff", label: "Zaposleni", permission: "staff.manage" },
  { href: "/settings/roles", label: "Uloge i dozvole", permission: "staff.manage" },
  { href: "/settings/schedule", label: "Kalendar", permission: "schedule.configure" },
  { href: "/settings/catalog", label: "Cenovnik", permission: "catalog.configure" },
  { href: "/settings/audit", label: "Dnevnik aktivnosti", permission: "audit.read" },
];

import type { AppPathname } from "@/i18n/routing";

export const NAV_ITEMS: { href: AppPathname; key: "platform" | "features" | "dental" | "pricing" | "about" }[] = [
  { href: "/platform", key: "platform" },
  { href: "/features", key: "features" },
  { href: "/solutions/dental-clinics", key: "dental" },
  { href: "/pricing", key: "pricing" },
  { href: "/about", key: "about" },
];

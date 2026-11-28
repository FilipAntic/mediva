import type { AppPathname } from "@/i18n/routing";

export const NAV_ITEMS: { href: AppPathname; key: "platform" | "features" | "solutions" | "pricing" | "about" }[] = [
  { href: "/platform", key: "platform" },
  { href: "/features", key: "features" },
  { href: "/solutions", key: "solutions" },
  { href: "/pricing", key: "pricing" },
  { href: "/about", key: "about" },
];

import { FEATURES } from "./modules";
import { ARTICLES } from "./resources";
import type { Locale } from "@/i18n/routing";

/** Translate a dynamic slug to another locale (feature pages and articles have localized slugs). */
export function alternateSlug(pathname: string, slug: string, from: Locale, to: Locale): string | null {
  if (pathname === "/features/[slug]") return FEATURES.find((f) => f.slug[from] === slug)?.slug[to] ?? null;
  if (pathname === "/resources/[slug]") {
    const a = ARTICLES.find((x) => x.locale === from && x.slug === slug);
    if (!a) return null;
    return ARTICLES.find((x) => x.locale === to && x.translationKey === a.translationKey && x.status === "published")?.slug ?? null;
  }
  return slug;
}

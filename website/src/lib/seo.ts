import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type AppPathname, type Locale } from "@/i18n/routing";
import { ALLOW_INDEXING, SITE_URL } from "./site";

type Href = Parameters<typeof getPathname>[0]["href"];

/** Absolute URL of a page in a given locale (localized pathname). */
export function absoluteUrl(href: Href, locale: Locale) {
  return `${SITE_URL}${getPathname({ href, locale })}`;
}

/**
 * Metadata for a public page: localized title/description, canonical, hreflang alternates (incl. x-default),
 * Open Graph/Twitter. `hrefFor` lets dynamic pages give each locale its own slug (or omit a locale that has no
 * translation, so no hreflang points to a missing page).
 */
export function pageMetadata(opts: {
  locale: Locale;
  href: Href;
  title: string;
  description: string;
  hrefFor?: Partial<Record<Locale, Href | null>>;
  noindex?: boolean;
  ogType?: "website" | "article";
  absoluteTitle?: boolean;
}): Metadata {
  const languages: Record<string, string> = {};
  for (const l of routing.locales) {
    const h = opts.hrefFor ? opts.hrefFor[l] : opts.href;
    if (h) languages[l === "sr" ? "sr-Latn-RS" : "en"] = absoluteUrl(h, l);
  }
  const defaultHref = opts.hrefFor ? opts.hrefFor[routing.defaultLocale] : opts.href;
  if (defaultHref) languages["x-default"] = absoluteUrl(defaultHref, routing.defaultLocale);
  const canonical = absoluteUrl(opts.href, opts.locale);
  const index = ALLOW_INDEXING && !opts.noindex;
  return {
    title: opts.absoluteTitle ? { absolute: opts.title } : opts.title,
    description: opts.description,
    alternates: { canonical, languages },
    robots: index ? { index: true, follow: true } : { index: false, follow: !opts.noindex },
    openGraph: {
      type: opts.ogType ?? "website",
      url: canonical,
      title: opts.title,
      description: opts.description,
      siteName: "MEDORA",
      locale: opts.locale === "sr" ? "sr_RS" : "en_US",
      alternateLocale: opts.locale === "sr" ? ["en_US"] : ["sr_RS"],
    },
    twitter: { card: "summary_large_image", title: opts.title, description: opts.description },
  };
}

export type { AppPathname };

import { defineRouting } from "next-intl/routing";

/**
 * Locales of the public website. Serbian Latin is the primary market language.
 * Serbian Cyrillic can be added later as "sr-Cyrl" (message file + entry here + pathnames).
 *
 * Localized pathnames: Serbian URLs use Serbian words (SEO: people search in Serbian, URLs are shown in results).
 */
export const routing = defineRouting({
  locales: ["sr", "en"],
  defaultLocale: "sr",
  localePrefix: "always",
  // Serbian is the main market: the bare domain always opens /sr; English only via the language switch or /en links.
  localeDetection: false,
  // hreflang alternates are emitted per page in metadata (absolute URLs from SITE_URL), not as Link headers.
  alternateLinks: false,
  pathnames: {
    "/": "/",
    "/platform": { sr: "/platforma", en: "/platform" },
    "/features": { sr: "/funkcije", en: "/features" },
    "/features/[slug]": { sr: "/funkcije/[slug]", en: "/features/[slug]" },
    "/solutions": { sr: "/resenja", en: "/solutions" },
    "/solutions/dental-clinics": { sr: "/resenja/stomatoloske-ordinacije", en: "/solutions/dental-clinics" },
    "/solutions/microbiology-laboratories": { sr: "/resenja/mikrobioloske-laboratorije", en: "/solutions/microbiology-laboratories" },
    "/pricing": { sr: "/cene", en: "/pricing" },
    "/demo": { sr: "/demo", en: "/demo" },
    "/about": { sr: "/o-nama", en: "/about" },
    "/contact": { sr: "/kontakt", en: "/contact" },
    // Serbian only (the English path answers 404); see content/form-templates.ts.
    "/free-dental-forms": { sr: "/besplatni-obrasci-za-stomatoloske-ordinacije", en: "/free-dental-forms" },
    // Serbian only, for paid campaigns (noindex, not in the menu or sitemap); see content/clinic-landing.ts.
    "/for-clinics": { sr: "/za-ordinacije", en: "/for-clinics" },
    "/resources": { sr: "/resursi", en: "/resources" },
    "/resources/[slug]": { sr: "/resursi/[slug]", en: "/resources/[slug]" },
    "/privacy": { sr: "/privatnost", en: "/privacy" },
    "/terms": { sr: "/uslovi-koriscenja", en: "/terms" },
  },
});

export type Locale = (typeof routing.locales)[number];
export type AppPathname = keyof typeof routing.pathnames;

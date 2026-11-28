import { SITE_URL } from "./site";
import type { Locale } from "@/i18n/routing";

/**
 * Structured data with verifiable facts only: no ratings, reviews, prices, awards or addresses.
 * Organization/WebSite are site-wide; SoftwareApplication describes the product without an offer.
 */
export function organizationLd(description: string) {
  return { "@context": "https://schema.org", "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "MEDORA", url: SITE_URL, description };
}

export function websiteLd(locale: Locale) {
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "MEDORA", url: `${SITE_URL}/${locale}`, inLanguage: locale === "sr" ? "sr-Latn" : "en", publisher: { "@id": `${SITE_URL}/#organization` } };
}

export function softwareLd(locale: Locale, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "MEDORA",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: locale === "sr" ? "Softver za stomatološke ordinacije" : "Dental practice management software",
    operatingSystem: "Web",
    inLanguage: "sr-Latn",
    description,
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

export function faqLd(items: { q: string; a: string }[]) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })) };
}

export function breadcrumbLd(items: { name: string; url: string }[]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })) };
}

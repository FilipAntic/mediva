import { SITE_URL } from "./site";
import type { Locale } from "@/i18n/routing";

/**
 * Structured data with verifiable facts only: no ratings, reviews, prices, awards or addresses.
 * Organization/WebSite are site-wide; SoftwareApplication describes the product without an offer.
 */
export const INSTAGRAM_URL = "https://www.instagram.com/mediva_rs/";
export const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61597051297844";

/** Official Mediva profiles. Listed as `sameAs` so search engines connect them to this site. */
export const SOCIAL_PROFILES = [
  "https://www.linkedin.com/company/mediva-rs/",
  INSTAGRAM_URL,
  FACEBOOK_URL,
];

/** The founder, as already named in the privacy policy. */
const FOUNDER = { "@type": "Person", name: "Filip Antić", sameAs: "https://www.linkedin.com/in/antic-filip/" };

export function organizationLd({ description, contactEmail }: { description: string; contactEmail: string | null }) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Mediva",
    url: SITE_URL,
    logo: `${SITE_URL}/mediva-logo.png`,
    description,
    sameAs: SOCIAL_PROFILES,
    founder: FOUNDER,
    ...(contactEmail ? { email: contactEmail } : {}),
  };
}

export function websiteLd(locale: Locale) {
  return { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Mediva", url: `${SITE_URL}/${locale}`, inLanguage: locale === "sr" ? "sr-Latn" : "en", publisher: { "@id": `${SITE_URL}/#organization` } };
}

const SOFTWARE_SUBCATEGORY = {
  dental: { sr: "Softver za stomatološke ordinacije", en: "Dental practice management software" },
  laboratory: { sr: "Softver za mikrobiološke laboratorije", en: "Microbiology laboratory software" },
} as const;

export function softwareLd(locale: Locale, description: string, audience: keyof typeof SOFTWARE_SUBCATEGORY = "dental") {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Mediva",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: SOFTWARE_SUBCATEGORY[audience][locale],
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

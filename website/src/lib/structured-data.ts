import { SITE_URL } from "./site";
import type { Locale } from "@/i18n/routing";
import type { PublicPlan } from "@/content/plans";

/**
 * Structured data with verifiable facts only: no ratings, reviews, awards or addresses. Prices are the public
 * plan prices from content/plans.ts (the same numbers as the pricing page), so AI search and search engines quote
 * them correctly. Organization/WebSite are site-wide; SoftwareApplication describes the product and its plans.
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

/** Mediva is sold to clinics and laboratories in Serbia; the app is in Serbian (Latin script). */
const AREA_SERVED = { "@type": "Country", name: "Serbia" } as const;
const PRICE_CURRENCY = "EUR";

export type OfferPlan = Pick<PublicPlan, "priceMonthlyEur" | "priceYearlyEur"> & { name: string };

/** One offer per plan with a public price; plans priced on request are left out (no invented price). */
export function planOffersLd(plans: OfferPlan[]) {
  return plans.flatMap((plan) => {
    if (plan.priceMonthlyEur === null) return [];
    const monthly = { "@type": "UnitPriceSpecification", price: plan.priceMonthlyEur, priceCurrency: PRICE_CURRENCY, unitCode: "MON", referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" } };
    const yearly = plan.priceYearlyEur === undefined ? [] : [{ "@type": "UnitPriceSpecification", price: plan.priceYearlyEur, priceCurrency: PRICE_CURRENCY, unitCode: "ANN", referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "ANN" } }];
    return [{ "@type": "Offer", name: plan.name, price: plan.priceMonthlyEur, priceCurrency: PRICE_CURRENCY, priceSpecification: [monthly, ...yearly], areaServed: AREA_SERVED }];
  });
}

export function softwareLd(opts: {
  locale: Locale;
  description: string;
  audience?: keyof typeof SOFTWARE_SUBCATEGORY;
  /** Names of the available modules, in the page language. */
  featureList?: string[];
  offers?: ReturnType<typeof planOffersLd>;
}) {
  const audience = opts.audience ?? "dental";
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#software-${audience}`,
    name: "Mediva",
    url: SITE_URL,
    applicationCategory: "BusinessApplication",
    applicationSubCategory: SOFTWARE_SUBCATEGORY[audience][opts.locale],
    operatingSystem: "Web",
    inLanguage: "sr-Latn",
    availableOnDevice: "Desktop, tablet, phone (web browser)",
    areaServed: AREA_SERVED,
    description: opts.description,
    ...(opts.featureList?.length ? { featureList: opts.featureList } : {}),
    ...(opts.offers?.length ? { offers: opts.offers } : {}),
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

/** Articles signed by the Mediva team are by the organization itself; any other byline is a named person. */
export function articleAuthorLd(author: string, aboutUrl: string) {
  if (/^Mediva (tim|team)$/i.test(author.trim())) return { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Mediva", url: aboutUrl };
  return { "@type": "Person", name: author };
}

export function faqLd(items: { q: string; a: string }[]) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })) };
}

export function breadcrumbLd(items: { name: string; url: string }[]) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })) };
}

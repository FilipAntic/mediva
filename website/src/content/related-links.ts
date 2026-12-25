/**
 * Links from the main pages to feature pages, guides and tools (internal linking for visitors and search engines).
 * Labels say what is on the target page. Most guides and the forms exist only in Serbian, so English has fewer links;
 * tests/related-links.test.ts checks that every target exists in the language of the page.
 */
import type { Locale } from "@/i18n/routing";
import { FEATURES, type FeatureKey } from "./modules";
import { FORM_TEMPLATES_PATHNAME } from "./form-templates";
import { LABORATORY_PATHNAME } from "./plans";
import { ARTICLES } from "./resources";

type LinkTarget =
  | { page: "/pricing" | "/demo" | "/solutions/dental-clinics" | typeof FORM_TEMPLATES_PATHNAME | typeof LABORATORY_PATHNAME }
  | { feature: FeatureKey }
  /** translationKey of an article. */
  | { article: string };

interface RelatedLink {
  label: string;
  target: LinkTarget;
}

export interface RelatedLinkGroup {
  title: string;
  links: RelatedLink[];
}

export type RelatedLinksPage = "home" | "dentalClinics" | "pricing" | "forms" | "laboratories";

export const RELATED_LINKS: Record<RelatedLinksPage, Partial<Record<Locale, RelatedLinkGroup>>> = {
  home: {
    sr: {
      title: "Pogledajte detaljnije",
      links: [
        { label: "Elektronski stomatološki karton i odontogram", target: { feature: "dentalChart" } },
        { label: "AI diktiranje na srpskom jeziku", target: { feature: "voiceDocumentation" } },
        { label: "Zakazivanje pacijenata", target: { feature: "scheduling" } },
        { label: "Cene i paketi", target: { page: "/pricing" } },
        { label: "Uporedite programe za stomatologe", target: { article: "software-comparison" } },
        { label: "Besplatni obrasci za stomatologe", target: { page: FORM_TEMPLATES_PATHNAME } },
      ],
    },
    en: {
      title: "See the details",
      links: [
        { label: "Dental charting and odontogram", target: { feature: "dentalChart" } },
        { label: "AI dictation in Serbian", target: { feature: "voiceDocumentation" } },
        { label: "Appointment scheduling", target: { feature: "scheduling" } },
        { label: "Prices and plans", target: { page: "/pricing" } },
        { label: "Compare dental software in Serbia", target: { article: "software-comparison" } },
      ],
    },
  },
  dentalClinics: {
    sr: {
      title: "Funkcije i vodiči za vašu ordinaciju",
      links: [
        { label: "Zakazivanje pacijenata", target: { feature: "scheduling" } },
        { label: "Digitalni stomatološki karton", target: { feature: "dentalChart" } },
        { label: "Evidencija pacijenata", target: { feature: "patientRecords" } },
        { label: "AI glasovno diktiranje", target: { feature: "voiceDocumentation" } },
        { label: "Evidencija naplate i dugovanja", target: { feature: "financeReports" } },
        { label: "Praćenje pacijenata i kontrola", target: { feature: "followUp" } },
        { label: "Zaposleni, uloge i lokacije", target: { feature: "clinicAdministration" } },
        { label: "Prelazak sa starog programa", target: { article: "data-migration" } },
        { label: "Kako otvoriti stomatološku ordinaciju", target: { article: "opening-clinic" } },
      ],
    },
    en: {
      title: "Features and guides for your practice",
      links: [
        { label: "Appointment scheduling", target: { feature: "scheduling" } },
        { label: "Dental charting", target: { feature: "dentalChart" } },
        { label: "Patient records", target: { feature: "patientRecords" } },
        { label: "AI voice documentation", target: { feature: "voiceDocumentation" } },
        { label: "Billing and balances", target: { feature: "financeReports" } },
        { label: "Patient follow-up and check-ups", target: { feature: "followUp" } },
        { label: "Staff, roles and locations", target: { feature: "clinicAdministration" } },
        { label: "How to choose dental software", target: { article: "choose-software" } },
      ],
    },
  },
  pricing: {
    sr: {
      title: "Pre nego što izaberete paket",
      links: [
        { label: "Šta uključuje besplatan program", target: { article: "free-software" } },
        { label: "Poređenje programa i cena u Srbiji", target: { article: "software-comparison" } },
        { label: "Kako preneti podatke iz starog programa", target: { article: "data-migration" } },
        { label: "AI diktiranje u Pro paketu", target: { feature: "voiceDocumentation" } },
        { label: "Naplata i izveštaji u Pro paketu", target: { feature: "financeReports" } },
        { label: "Program za mikrobiološke laboratorije", target: { page: LABORATORY_PATHNAME } },
      ],
    },
    en: {
      title: "Before you choose a plan",
      links: [
        { label: "Compare dental software and prices in Serbia", target: { article: "software-comparison" } },
        { label: "AI dictation in the Pro plan", target: { feature: "voiceDocumentation" } },
        { label: "Billing and reports in the Pro plan", target: { feature: "financeReports" } },
        { label: "Software for microbiology laboratories", target: { page: LABORATORY_PATHNAME } },
      ],
    },
  },
  forms: {
    sr: {
      title: "Uz obrasce",
      links: [
        { label: "Kako napraviti plan terapije za pacijenta", target: { article: "treatment-plan-template" } },
        { label: "Digitalni stomatološki karton", target: { feature: "dentalChart" } },
        { label: "Evidencija pacijenata i anamneza", target: { feature: "patientRecords" } },
        { label: "Kako otvoriti stomatološku ordinaciju", target: { article: "opening-clinic" } },
        { label: "Program za stomatološke ordinacije", target: { page: "/solutions/dental-clinics" } },
      ],
    },
  },
  laboratories: {
    sr: {
      title: "Pre nego što izaberete program",
      links: [
        { label: "Kako izabrati program za laboratoriju", target: { article: "lab-software" } },
        { label: "Cene i paketi", target: { page: "/pricing" } },
      ],
    },
    en: {
      title: "Before you choose",
      links: [{ label: "Prices and plans", target: { page: "/pricing" } }],
    },
  },
};

/** Guides and tools shown on a feature page, next to the related features. */
export const FEATURE_GUIDES: Record<FeatureKey, Partial<Record<Locale, RelatedLink[]>>> = {
  dentalChart: {
    sr: [
      { label: "Preuzmite obrazac za anamnezu", target: { page: FORM_TEMPLATES_PATHNAME } },
      { label: "Plan terapije za pacijenta: šta treba da sadrži", target: { article: "treatment-plan-template" } },
    ],
  },
  voiceDocumentation: { sr: [{ label: "Kako radi AI diktiranje za stomatologe", target: { article: "ai-dictation" } }] },
  scheduling: {
    sr: [{ label: "Kako smanjiti broj propuštenih termina", target: { article: "missed-appointments" } }],
    en: [{ label: "How to reduce missed appointments", target: { article: "missed-appointments" } }],
  },
  patientRecords: {
    sr: [
      { label: "Kako preneti kartone iz starog programa", target: { article: "data-migration" } },
      { label: "Besplatni obrasci za ordinaciju", target: { page: FORM_TEMPLATES_PATHNAME } },
    ],
  },
  followUp: {
    sr: [{ label: "Šta raditi kada pacijent ne dođe na termin", target: { article: "missed-appointments" } }],
    en: [{ label: "What to do when a patient misses an appointment", target: { article: "missed-appointments" } }],
  },
  financeReports: { sr: [{ label: "Kako organizovati naplatu u ordinaciji", target: { article: "dental-billing" } }] },
  clinicAdministration: {
    sr: [
      { label: "Program za vođenje ordinacije: kako ga izabrati i uvesti", target: { article: "practice-software-guide" } },
      { label: "Kako otvoriti stomatološku ordinaciju", target: { article: "opening-clinic" } },
    ],
  },
};

/** The page address for next-intl's Link; null when the target does not exist in this language. */
export function relatedLinkHref(target: LinkTarget, locale: Locale) {
  if ("page" in target) return target.page === FORM_TEMPLATES_PATHNAME && locale !== "sr" ? null : target.page;
  if ("feature" in target) {
    const feature = FEATURES.find((f) => f.key === target.feature);
    return feature ? { pathname: "/features/[slug]" as const, params: { slug: feature.slug[locale] } } : null;
  }
  const article = ARTICLES.find((a) => a.translationKey === target.article && a.locale === locale && a.status === "published");
  return article ? { pathname: "/resources/[slug]" as const, params: { slug: article.slug } } : null;
}

const RELATED_FEATURE_COUNT = 3;

/** The next features in the list, wrapping around, so every feature page gets the same number of links. */
export function relatedFeatures(key: FeatureKey) {
  const position = FEATURES.findIndex((f) => f.key === key);
  return Array.from({ length: RELATED_FEATURE_COUNT }, (_, i) => FEATURES[(position + i + 1) % FEATURES.length]);
}

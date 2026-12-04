/**
 * Search-engine rules for clinic sites. Real clinics' sites are indexable (basic SEO is part of the product);
 * test and demo clinics listed in SITES_NOINDEX (comma-separated site names) are never shown on Google, so
 * patients can't find a clinic that doesn't exist.
 */
export function parseSiteList(raw: string | undefined): Set<string> {
  return new Set((raw ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
}

export function isHiddenFromSearch(slug: string, raw: string | undefined = process.env.SITES_NOINDEX): boolean {
  return parseSiteList(raw).has(slug.toLowerCase());
}

/** The Mediva link in clinic-site footers (a referral back to the product). */
export const MADE_WITH_MEDIVA_URL = "https://www.mediva.rs/sr?utm_source=sajt-ordinacije&utm_medium=referral";

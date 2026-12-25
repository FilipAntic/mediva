import type { MetadataRoute } from "next";
import { routing, type AppPathname, type Locale } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo";
import { FEATURES } from "@/content/modules";
import { ARTICLES } from "@/content/resources";
import { FORM_TEMPLATES_PATHNAME } from "@/content/form-templates";

type Href = Parameters<typeof absoluteUrl>[0];
const hreflang = (l: Locale) => (l === "sr" ? "sr-Latn" : "en");

const STATIC_PAGES: Exclude<AppPathname, "/features/[slug]" | "/resources/[slug]">[] = [
  "/",
  "/solutions/dental-clinics",
  "/solutions/microbiology-laboratories",
  "/platform",
  "/features",
  "/demo",
  "/pricing",
  "/solutions",
  "/resources",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
];

/**
 * One entry per language. No priority or change frequency: Google ignores them. `lastModified` only where the real
 * date is known (articles); a made-up date would make search engines ignore all of them.
 */
function entry(hrefFor: Partial<Record<Locale, Href>>, lastModified?: string) {
  const languages = Object.fromEntries(routing.locales.filter((l) => hrefFor[l]).map((l) => [hreflang(l), absoluteUrl(hrefFor[l]!, l)]));
  return routing.locales.filter((l) => hrefFor[l]).map((l) => ({
    url: absoluteUrl(hrefFor[l]!, l), lastModified, alternates: { languages },
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const out: MetadataRoute.Sitemap = [];
  for (const href of STATIC_PAGES) out.push(...entry({ sr: href, en: href }));
  out.push(...entry({ sr: FORM_TEMPLATES_PATHNAME }));
  for (const f of FEATURES) {
    out.push(...entry({
      sr: { pathname: "/features/[slug]", params: { slug: f.slug.sr } },
      en: { pathname: "/features/[slug]", params: { slug: f.slug.en } },
    }));
  }
  const published = ARTICLES.filter((a) => a.status === "published" && !a.noindex);
  for (const key of new Set(published.map((a) => a.translationKey))) {
    const byLocale = Object.fromEntries(published.filter((a) => a.translationKey === key).map((a) => [a.locale, a]));
    const hrefFor = Object.fromEntries(Object.entries(byLocale).map(([l, a]) => [l, { pathname: "/resources/[slug]", params: { slug: a.slug } }])) as Partial<Record<Locale, Href>>;
    const updated = Object.values(byLocale).map((a) => a.updated).sort().at(-1);
    out.push(...entry(hrefFor, updated));
  }
  return out;
}

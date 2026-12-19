import type { MetadataRoute } from "next";
import { routing, type AppPathname, type Locale } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo";
import { FEATURES } from "@/content/modules";
import { ARTICLES } from "@/content/resources";
import { FORM_TEMPLATES_PATHNAME } from "@/content/form-templates";

type Href = Parameters<typeof absoluteUrl>[0];
const hreflang = (l: Locale) => (l === "sr" ? "sr-Latn" : "en");

const STATIC: { href: Exclude<AppPathname, "/features/[slug]" | "/resources/[slug]">; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { href: "/", priority: 1, changeFrequency: "weekly" },
  { href: "/solutions/dental-clinics", priority: 0.9, changeFrequency: "monthly" },
  { href: "/solutions/microbiology-laboratories", priority: 0.9, changeFrequency: "monthly" },
  { href: "/platform", priority: 0.8, changeFrequency: "monthly" },
  { href: "/features", priority: 0.8, changeFrequency: "monthly" },
  { href: "/demo", priority: 0.8, changeFrequency: "monthly" },
  { href: "/pricing", priority: 0.7, changeFrequency: "monthly" },
  { href: "/solutions", priority: 0.6, changeFrequency: "monthly" },
  { href: "/resources", priority: 0.6, changeFrequency: "weekly" },
  { href: "/about", priority: 0.5, changeFrequency: "monthly" },
  { href: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { href: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { href: "/terms", priority: 0.2, changeFrequency: "yearly" },
];

function entry(hrefFor: Partial<Record<Locale, Href>>, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"], lastModified?: string) {
  const languages = Object.fromEntries(routing.locales.filter((l) => hrefFor[l]).map((l) => [hreflang(l), absoluteUrl(hrefFor[l]!, l)]));
  return routing.locales.filter((l) => hrefFor[l]).map((l) => ({
    url: absoluteUrl(hrefFor[l]!, l), priority, changeFrequency, lastModified, alternates: { languages },
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const out: MetadataRoute.Sitemap = [];
  for (const s of STATIC) out.push(...entry({ sr: s.href, en: s.href }, s.priority, s.changeFrequency));
  out.push(...entry({ sr: FORM_TEMPLATES_PATHNAME }, 0.7, "monthly"));
  for (const f of FEATURES) {
    out.push(...entry({
      sr: { pathname: "/features/[slug]", params: { slug: f.slug.sr } },
      en: { pathname: "/features/[slug]", params: { slug: f.slug.en } },
    }, 0.8, "monthly"));
  }
  const published = ARTICLES.filter((a) => a.status === "published" && !a.noindex);
  for (const key of new Set(published.map((a) => a.translationKey))) {
    const byLocale = Object.fromEntries(published.filter((a) => a.translationKey === key).map((a) => [a.locale, a]));
    const hrefFor = Object.fromEntries(Object.entries(byLocale).map(([l, a]) => [l, { pathname: "/resources/[slug]", params: { slug: a.slug } }])) as Partial<Record<Locale, Href>>;
    const updated = Object.values(byLocale).map((a) => a.updated).sort().at(-1);
    out.push(...entry(hrefFor, 0.6, "monthly", updated));
  }
  return out;
}

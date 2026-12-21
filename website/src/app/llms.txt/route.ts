import { getTranslations } from "next-intl/server";
import { absoluteUrl } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/lib/site";
import { buildLlmsTxt, type LlmsLink } from "@/lib/llms-txt";
import { FEATURES } from "@/content/modules";
import { publishedArticles } from "@/content/resources";
import { FORM_TEMPLATES_PAGE, FORM_TEMPLATES_PATHNAME } from "@/content/form-templates";
import { LABORATORY_PATHNAME } from "@/content/plans";

/** Built once per deployment from the site's own content (Serbian first: the main market). */
export const dynamic = "force-static";

type MetaNamespace = "home" | "dentalPage" | "labPage" | "pricing" | "features" | "demo" | "about" | "contact";

async function pageLink(locale: "sr" | "en", namespace: MetaNamespace, href: Parameters<typeof absoluteUrl>[0]): Promise<LlmsLink> {
  const t = await getTranslations({ locale, namespace });
  return { label: t("meta.title"), url: absoluteUrl(href, locale), note: t("meta.description") };
}

async function mainPages(locale: "sr" | "en"): Promise<LlmsLink[]> {
  return Promise.all([
    pageLink(locale, "home", "/"),
    pageLink(locale, "dentalPage", "/solutions/dental-clinics"),
    pageLink(locale, "labPage", LABORATORY_PATHNAME),
    pageLink(locale, "pricing", "/pricing"),
    pageLink(locale, "features", "/features"),
    pageLink(locale, "demo", "/demo"),
    pageLink(locale, "about", "/about"),
    pageLink(locale, "contact", "/contact"),
  ]);
}

async function featureLinks(): Promise<LlmsLink[]> {
  const t = await getTranslations({ locale: "sr", namespace: "features" });
  return FEATURES.map((f) => ({
    label: t(`items.${f.key}.meta.title`),
    url: absoluteUrl({ pathname: "/features/[slug]", params: { slug: f.slug.sr } }, "sr"),
    note: t(`items.${f.key}.meta.description`),
  }));
}

function articleLinks(locale: "sr" | "en"): LlmsLink[] {
  return publishedArticles(locale)
    .filter((a) => !a.noindex)
    .map((a) => ({ label: a.title, url: absoluteUrl({ pathname: "/resources/[slug]", params: { slug: a.slug } }, locale), note: a.summary }));
}

export async function GET(): Promise<Response> {
  const brand = await getTranslations({ locale: "en", namespace: "brand" });
  const about = await getTranslations({ locale: "en", namespace: "about" });
  const pricing = await getTranslations({ locale: "en", namespace: "pricing" });
  const inBrief = (about.raw("sections") as { title: string; body: string }[]).at(-1)!;
  const formsPage: LlmsLink = { label: FORM_TEMPLATES_PAGE.meta.title, url: absoluteUrl(FORM_TEMPLATES_PATHNAME, "sr"), note: FORM_TEMPLATES_PAGE.meta.description };
  const body = buildLlmsTxt({
    title: "Mediva",
    summary: brand("description"),
    details: [
      inBrief.body,
      pricing("hero.lead"),
      "The website is in Serbian (main market, Latin script) and English. The app itself is in Serbian.",
      ...(CONTACT_EMAIL ? [`Contact: ${CONTACT_EMAIL}`] : []),
    ],
    sections: [
      { title: "Main pages (Serbian)", links: await mainPages("sr") },
      { title: "Features (Serbian)", links: await featureLinks() },
      { title: "Articles (Serbian)", links: articleLinks("sr") },
      { title: "Free resources", links: [formsPage] },
      { title: "English", links: [...(await mainPages("en")), ...articleLinks("en")] },
    ],
  });
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}

import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { publishedArticles } from "@/content/resources";
import { FORM_TEMPLATES_PAGE, FORM_TEMPLATES_PATHNAME } from "@/content/form-templates";
import { Section } from "@/components/ui/section";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { PageHero } from "@/components/marketing/blocks";

export async function generateMetadata({ params }: PageProps<"/[locale]/resources">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "resources" });
  return pageMetadata({ locale, href: "/resources", title: t("meta.title"), description: t("meta.description") });
}

export default async function ResourcesPage({ params }: PageProps<"/[locale]/resources">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("resources");
  const nav = await getTranslations("nav");
  const articles = publishedArticles(locale);
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("resources"), href: "/resources" }]} />
      <Section tone="white" className="pt-4 md:pt-8">
        {articles.length === 0 ? <p className="text-muted">{t("empty")}</p> : (
          <Stagger as="ul" className="grid gap-5 md:grid-cols-2">
            {articles.map((a) => (
              <StaggerItem as="li" key={a.slug} className="group relative flex flex-col rounded-panel border border-line p-7 transition-[border-color,box-shadow] hover:border-teal/40 hover:shadow-lift">
                <p className="text-sm text-muted">{t("readingTime", { minutes: a.readingMinutes })}</p>
                <h2 className="mt-3 text-2xl font-bold leading-snug">
                  <Link href={{ pathname: "/resources/[slug]", params: { slug: a.slug } }} className="after:absolute after:inset-0 after:content-['']">{a.title}</Link>
                </h2>
                <p className="mt-3 flex-1 leading-relaxed text-muted">{a.summary}</p>
                <ArrowRight className="mt-5 size-5 text-teal-ink transition-transform group-hover:translate-x-1" aria-hidden />
              </StaggerItem>
            ))}
          </Stagger>
        )}
        {locale === "sr" && (
          <Link href={FORM_TEMPLATES_PATHNAME} className="group mt-5 flex items-center justify-between gap-4 rounded-panel border border-line bg-canvas p-7 hover:border-teal/40">
            <span>
              <span className="block font-display text-xl font-bold">{FORM_TEMPLATES_PAGE.hero.title}</span>
              <span className="mt-2 block leading-relaxed text-muted">Upitnik za anamnezu, saglasnosti, plan terapije i postoperativno uputstvo u Word i PDF formatu.</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-teal-ink transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        )}
      </Section>
    </>
  );
}

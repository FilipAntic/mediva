import type { Metadata } from "next";
import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { FEATURES, MODULES, type FeatureKey, type ModuleKey } from "@/content/modules";
import { LABORATORY_PATHNAME } from "@/content/plans";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { Section, SectionHeading } from "@/components/ui/section";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { MiniScreen, type ScreenKey } from "@/components/product/screens";
import { PageHero } from "@/components/marketing/blocks";
import { CtaSection } from "@/components/marketing/cta-section";

/** A card without a feature page of its own (`feature`) links to the plans that include it; the laboratory card to its own page. */
type Card = { title: string; body: string; screen: ScreenKey; feature?: FeatureKey; module?: ModuleKey };
type Category = { key: string; title: string; lead: string; cards: Card[] };

export async function generateMetadata({ params }: PageProps<"/[locale]/features">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "features" });
  return pageMetadata({ locale, href: "/features", title: t("meta.title"), description: t("meta.description") });
}

async function CategoryBlock({ c, index }: { c: Category; index: number }) {
  const t = await getTranslations("features");
  const locale = (await getLocale()) as Locale;
  return (
    <Section tone={index % 2 ? "canvas" : "white"} id={c.key}>
      <SectionHeading title={c.title} lead={c.lead} />
      <Stagger as="ul" className={`mt-10 grid gap-5 sm:grid-cols-2 ${c.cards.length === 4 ? "" : "lg:grid-cols-3"}`}>
        {c.cards.map((card) => {
          const featurePage = FEATURES.find((x) => x.key === card.feature);
          const href = featurePage ? { pathname: "/features/[slug]" as const, params: { slug: featurePage.slug[locale] } } : card.module === "laboratory" ? LABORATORY_PATHNAME : "/pricing";
          return (
            <StaggerItem as="li" key={card.title} className="group relative flex flex-col rounded-card border border-line bg-white p-4 transition-[border-color,box-shadow] hover:border-teal/40 hover:shadow-lift">
              <MiniScreen k={card.screen} label={card.title} />
              <div className="mt-4 flex items-start justify-between gap-3 px-1">
                <h3 className="text-base font-bold leading-snug">
                  <Link href={href} className="after:absolute after:inset-0 after:content-['']">{card.title}</Link>
                </h3>
                <StatusBadge status="available" className="shrink-0" />
              </div>
              <p className="mt-2 flex-1 px-1 text-[0.9375rem] leading-relaxed text-muted">{card.body}</p>
              <span className="mt-3 inline-flex items-center gap-1 px-1 text-sm font-semibold text-teal-ink">{t(href !== "/pricing" ? "details" : "seePlans")} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
            </StaggerItem>
          );
        })}
      </Stagger>
    </Section>
  );
}

export default async function FeaturesPage({ params }: PageProps<"/[locale]/features">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("features");
  const tm = await getTranslations("modules");
  const nav = await getTranslations("nav");
  const b = await getTranslations("brand");
  const categories = t.raw("categories") as Category[];
  const roadmap = MODULES.filter((m) => m.status !== "available");
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("features"), href: "/features" }]}>
        <nav aria-label={t("hero.eyebrow")} className="flex flex-wrap gap-2">
          {categories.map((c) => <a key={c.key} href={`#${c.key}`} className="rounded-full border border-line-strong bg-white px-4 py-2 text-sm font-semibold hover:border-navy/40">{c.title}</a>)}
        </nav>
      </PageHero>
      {categories.map((c, i) => <CategoryBlock key={c.key} c={c} index={i} />)}
      <Section tone={categories.length % 2 ? "canvas" : "white"} id="u-razvoju">
        <SectionHeading title={t("roadmapTitle")} lead={t("roadmapLead")} />
        <Stagger as="ul" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roadmap.map((m) => (
            <StaggerItem as="li" key={m.key} className="rounded-card border border-dashed border-line-strong bg-white/70 p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-canvas text-muted"><Icon name={m.icon} className="size-4" /></span>
                <StatusBadge status={m.status} />
              </div>
              <h3 className="mt-3 font-bold">{tm(`${m.key}.name`)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{tm(`${m.key}.description`)}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <div className="pt-20 md:pt-24" />
      <CtaSection title={b("promise")} lead={b("description")} primary={{ label: b("cta.demo"), href: "/demo" }} secondary={{ label: b("cta.presentation"), href: "/contact" }} />
    </>
  );
}

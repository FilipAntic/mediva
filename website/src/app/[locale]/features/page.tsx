import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { FEATURES, MODULES } from "@/content/modules";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { Section, SectionHeading } from "@/components/ui/section";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { PageHero } from "@/components/marketing/blocks";
import { CtaSection } from "@/components/marketing/cta-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/features">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "features.meta" });
  return pageMetadata({ locale, href: "/features", title: t("title"), description: t("description") });
}

export default async function FeaturesPage({ params }: PageProps<"/[locale]/features">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("features");
  const tm = await getTranslations("modules");
  const nav = await getTranslations("nav");
  const common = await getTranslations("common");
  const roadmap = MODULES.filter((m) => m.status !== "available");
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("features"), href: "/features" }]} />
      <Section tone="white" className="pt-6 md:pt-10">
        <SectionHeading title={t("availableTitle")} />
        <Stagger as="ul" className="mt-10 grid gap-4 md:grid-cols-2">
          {FEATURES.map((f) => (
            <StaggerItem as="li" key={f.key} className="group relative flex gap-5 rounded-card border border-line bg-white p-6 transition-[border-color,box-shadow] hover:border-teal/40 hover:shadow-lift">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-clinical text-navy"><Icon name={f.icon} className="size-5" /></span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold">
                    <Link href={{ pathname: "/features/[slug]", params: { slug: f.slug[locale] } }} className="after:absolute after:inset-0 after:content-['']">{t(`items.${f.key}.name`)}</Link>
                  </h3>
                  <StatusBadge status="available" />
                </div>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{t(`items.${f.key}.meta.description`)}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-teal-ink">{common("learnMore")} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <Section tone="canvas">
        <SectionHeading title={t("roadmapTitle")} lead={t("roadmapLead")} />
        <Stagger as="ul" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roadmap.map((m) => (
            <StaggerItem as="li" key={m.key} className="rounded-card border border-dashed border-line-strong bg-white/70 p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-canvas text-muted"><Icon name={m.icon} className="size-5" /></span>
                <StatusBadge status={m.status} />
              </div>
              <h3 className="mt-4 text-lg font-bold">{tm(`${m.key}.name`)}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{tm(`${m.key}.description`)}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <div className="pt-20 md:pt-28" />
      <CtaSection />
    </>
  );
}

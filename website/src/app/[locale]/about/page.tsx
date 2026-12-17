import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { Section } from "@/components/ui/section";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { PageHero } from "@/components/marketing/blocks";
import { CtaSection } from "@/components/marketing/cta-section";
import { START_FREE_HREF } from "@/content/plans";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "about" });
  return pageMetadata({ locale, href: "/about", title: t("meta.title"), description: t("meta.description") });
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const nav = await getTranslations("nav");
  const b = await getTranslations("brand");
  const sections = t.raw("sections") as { title: string; body: string }[];
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("about"), href: "/about" }]} />
      <Section tone="white" className="pt-4 md:pt-8">
        <Stagger className="mx-auto max-w-3xl space-y-12">
          {sections.map((s, i) => (
            <StaggerItem key={s.title} className="grid gap-3 md:grid-cols-[3rem_1fr]">
              <span className="font-display text-sm font-bold tabular-nums text-teal-ink">0{i + 1}</span>
              <div>
                <h2 className="text-2xl font-bold">{s.title}</h2>
                <p className="mt-3 text-lg leading-relaxed text-ink/85">{s.body}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <CtaSection title={t("cta.title")} lead={t("cta.lead")} primary={{ label: b("cta.startFree"), href: START_FREE_HREF as never }} secondary={{ label: b("cta.presentation"), href: "/contact" }} />
    </>
  );
}

import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { Section, SectionHeading } from "@/components/ui/section";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/blocks";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return pageMetadata({ locale, href: "/pricing", title: t("meta.title"), description: t("meta.description") });
}

/** No package cards or prices until commercial terms are actually defined. */
export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const nav = await getTranslations("nav");
  const b = await getTranslations("brand");
  const includes = t.raw("includes.items") as string[];
  const faq = t.raw("faq") as { q: string; a: string }[];
  return (
    <>
      <JsonLd data={faqLd(faq)} />
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("pricing"), href: "/pricing" }]} />
      <Section tone="white" className="pt-4 md:pt-8">
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-panel border border-line p-7 md:p-9">
            <h2 className="text-2xl font-bold">{t("includes.title")}</h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {includes.map((i) => <li key={i} className="flex gap-2.5"><Check className="mt-0.5 size-5 shrink-0 text-teal-ink" aria-hidden />{i}</li>)}
            </ul>
          </div>
          <div className="rounded-panel bg-clinical p-7 md:p-9">
            <h2 className="text-2xl font-bold">{t("terms.title")}</h2>
            <p className="mt-4 leading-relaxed text-ink/85">{t("terms.body")}</p>
          </div>
        </div>
      </Section>
      <Section tone="canvas">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title={(await getTranslations("home.faq"))("title")} />
          <Faq items={faq} />
        </div>
      </Section>
      <div className="pt-20 md:pt-24" />
      <CtaSection title={t("cta.title")} lead={t("cta.lead")} primary={{ label: b("cta.early"), href: "/register" }} secondary={{ label: b("cta.tryDemo"), href: "/demo" }} />
    </>
  );
}

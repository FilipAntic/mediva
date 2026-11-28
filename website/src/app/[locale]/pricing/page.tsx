import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { MODULES } from "@/content/modules";
import { StatusBadge } from "@/components/ui/status-badge";
import { Section, SectionHeading } from "@/components/ui/section";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/blocks";
import { PricingPlans } from "@/components/marketing/pricing-plans";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return pageMetadata({ locale, href: "/pricing", title: t("meta.title"), description: t("meta.description") });
}

export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const tm = await getTranslations("modules");
  const nav = await getTranslations("nav");
  const faq = t.raw("faq") as { q: string; a: string }[];
  return (
    <>
      <JsonLd data={faqLd(faq)} />
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("pricing"), href: "/pricing" }]} />
      <Section tone="white" className="pt-4 md:pt-8"><PricingPlans /></Section>
      <Section tone="canvas">
        <SectionHeading title={t("compare.title")} />
        <div className="mt-8 overflow-hidden rounded-panel border border-line bg-white">
          <table className="w-full text-left text-[0.9375rem]">
            <thead className="border-b border-line bg-canvas text-xs uppercase tracking-wider text-muted">
              <tr><th scope="col" className="px-5 py-3 font-semibold">{t("compare.module")}</th><th scope="col" className="px-5 py-3 font-semibold">{t("compare.status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {MODULES.map((m) => (
                <tr key={m.key}>
                  <th scope="row" className="px-5 py-3.5 font-semibold text-ink">{tm(`${m.key}.name`)}<span className="block text-sm font-normal text-muted">{tm(`${m.key}.description`)}</span></th>
                  <td className="px-5 py-3.5 align-top"><StatusBadge status={m.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section tone="white">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title={(await getTranslations("home.faq"))("title")} />
          <Faq items={faq} />
        </div>
      </Section>
      <CtaSection />
    </>
  );
}

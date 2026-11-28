import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { faqLd, organizationLd, softwareLd, websiteLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { Hero } from "@/components/marketing/hero";
import {
  DentalSection, HomeFaq, HowItWorks, ModuleGrid, Positioning, PricingPreview, Problem, SolutionFlow, TrustSection, VoiceSection,
} from "@/components/marketing/home-sections";
import { CtaSection } from "@/components/marketing/cta-section";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "home.meta" });
  return pageMetadata({ locale, href: "/", title: t("title"), description: t("description"), absoluteTitle: true });
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const meta = await getTranslations("meta");
  const faq = (await getTranslations("faq")).raw("items") as { q: string; a: string }[];
  return (
    <>
      <JsonLd data={[organizationLd(meta("defaultDescription")), websiteLd(locale), softwareLd(locale, meta("defaultDescription")), faqLd(faq)]} />
      <Hero />
      <Positioning />
      <Problem />
      <SolutionFlow />
      <ModuleGrid />
      <VoiceSection />
      <HowItWorks />
      <DentalSection />
      <TrustSection />
      <PricingPreview />
      <HomeFaq />
      <CtaSection />
    </>
  );
}

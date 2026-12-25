import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { productLd } from "@/lib/software-ld";
import { JsonLd } from "@/components/seo/json-ld";
import { RelatedLinks } from "@/components/marketing/related-links";
import { PlanComparisonSection } from "@/components/marketing/plan-comparison";
import { Hero } from "@/components/marketing/hero";
import {
  BusinessSection, DentalSection, StartFreeSection, FollowupSection, HomeFaq, ProblemsSection, ShowcaseSection, TrustSection, VoiceSection,
} from "@/components/marketing/home-sections";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "home" });
  return pageMetadata({ locale, href: "/", title: t("meta.title"), description: t("meta.description"), absoluteTitle: true });
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const brand = await getTranslations("brand");
  const faq = (await getTranslations("faq")).raw("items") as { q: string; a: string }[];
  return (
    <>
      <JsonLd data={[await productLd({ locale, description: brand("description"), audience: "dental" }), faqLd(faq)]} />
      <Hero />
      <ProblemsSection />
      <ShowcaseSection />
      <FollowupSection />
      <VoiceSection />
      <BusinessSection />
      <DentalSection />
      <RelatedLinks page="home" />
      <TrustSection tone="canvas" />
      <PlanComparisonSection />
      <StartFreeSection />
      <HomeFaq />
    </>
  );
}

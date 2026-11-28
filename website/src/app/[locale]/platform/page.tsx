import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Play } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { buttonVariants } from "@/components/ui/button";
import { ItemGrid, PageHero } from "@/components/marketing/blocks";
import { SolutionFlow, TrustSection } from "@/components/marketing/home-sections";
import { CtaSection } from "@/components/marketing/cta-section";

type Item = { title: string; body: string };

export async function generateMetadata({ params }: PageProps<"/[locale]/platform">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "platform.meta" });
  return pageMetadata({ locale, href: "/platform", title: t("title"), description: t("description") });
}

export default async function PlatformPage({ params }: PageProps<"/[locale]/platform">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("platform");
  const nav = await getTranslations("nav");
  const raw = (k: string) => t.raw(k as never) as Item[];
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("platform"), href: "/platform" }]}>
        <Link href="/demo" className={buttonVariants({ size: "lg" })}><Play className="fill-current" />{nav("demo")}</Link>
        <Link href="/features" className={buttonVariants({ variant: "secondary", size: "lg" })}>{nav("features")} <ArrowRight /></Link>
      </PageHero>
      <ItemGrid title={t("pillars.title")} items={raw("pillars.items")} cols={4} numbered />
      <SolutionFlow />
      <ItemGrid title={t("roles.title")} lead={t("roles.lead")} items={raw("roles.items")} tone="canvas" />
      <ItemGrid title={t("automation.title")} lead={t("automation.lead")} items={raw("automation.items")} cols={4} />
      <TrustSection />
      <ItemGrid title={t("tech.title")} lead={t("tech.lead")} items={raw("tech.items")} tone="canvas" />
      <div className="pt-20 md:pt-28" />
      <CtaSection />
    </>
  );
}

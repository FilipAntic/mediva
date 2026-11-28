import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { Reveal } from "@/components/motion/reveal";
import { ItemGrid, PageHero } from "@/components/marketing/blocks";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "about.meta" });
  return pageMetadata({ locale, href: "/about", title: t("title"), description: t("description") });
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const nav = await getTranslations("nav");
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("about"), href: "/about" }]} />
      <Section tone="white" className="pt-4 md:pt-8">
        <Reveal className="grid gap-10 md:grid-cols-2">
          <div className="rounded-panel bg-navy p-8 text-on-navy md:p-10">
            <h2 className="text-2xl font-bold text-white">{t("mission.title")}</h2>
            <p className="mt-4 text-lg leading-relaxed">{t("mission.body")}</p>
          </div>
          <div className="rounded-panel border border-line p-8 md:p-10">
            <h2 className="text-2xl font-bold">{t("stage.title")}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">{t("stage.body")}</p>
          </div>
        </Reveal>
      </Section>
      <ItemGrid title={t("principles.title")} items={t.raw("principles.items") as { title: string; body: string }[]} cols={4} tone="canvas" />
      <Section tone="white">
        <div className="flex flex-col items-start justify-between gap-6 rounded-panel border border-line bg-clinical/60 p-8 md:flex-row md:items-center md:p-10">
          <div>
            <h2 className="text-2xl font-bold">{t("contact.title")}</h2>
            <p className="mt-2 text-muted">{t("contact.body")}</p>
          </div>
          <Link href="/contact" className={buttonVariants()}>{t("contact.cta")} <ArrowRight /></Link>
        </div>
      </Section>
    </>
  );
}

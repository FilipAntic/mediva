import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Play } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { Reveal } from "@/components/motion/reveal";
import { ProductScreen, type ScreenKey } from "@/components/product/screens";
import { ItemGrid, PageHero } from "@/components/marketing/blocks";
import { TrustSection } from "@/components/marketing/home-sections";
import { CtaSection } from "@/components/marketing/cta-section";
import { cn } from "@/lib/utils";

type Item = { title: string; body: string };
type Step = { role: string; title: string; body: string; screen: ScreenKey };

export async function generateMetadata({ params }: PageProps<"/[locale]/platform">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "platform" });
  return pageMetadata({ locale, href: "/platform", title: t("meta.title"), description: t("meta.description") });
}

export default async function PlatformPage({ params }: PageProps<"/[locale]/platform">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("platform");
  const nav = await getTranslations("nav");
  const b = await getTranslations("brand");
  const steps = t.raw("flow.steps") as Step[];
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("platform"), href: "/platform" }]}>
        <Link href="/demo" className={buttonVariants({ size: "lg" })}><Play className="fill-current" />{b("cta.demo")}</Link>
        <Link href="/contact" className={buttonVariants({ variant: "secondary", size: "lg" })}>{b("cta.presentation")}</Link>
      </PageHero>
      <Section tone="white" className="pt-6 md:pt-10">
        <SectionHeading title={t("flow.title")} />
        <ol className="mt-12 space-y-16 md:space-y-20">
          {steps.map((s, i) => (
            <Reveal as="li" key={s.title} className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
              <div className={cn(i % 2 === 1 && "md:order-2")}>
                <p className="flex items-center gap-3 text-sm font-semibold">
                  <span className="flex size-8 items-center justify-center rounded-full bg-navy font-display text-white">{i + 1}</span>
                  <span className="uppercase tracking-wider text-teal-ink">{s.role}</span>
                </p>
                <h3 className="mt-4 text-2xl font-bold md:text-[1.75rem]">{s.title}</h3>
                <p className="mt-3 text-lg leading-relaxed text-muted">{s.body}</p>
              </div>
              <ProductScreen k={s.screen} label={s.title} sidebar={false} className={cn(i % 2 === 1 && "md:order-1")} />
            </Reveal>
          ))}
        </ol>
      </Section>
      <ItemGrid title={t("roles.title")} items={t.raw("roles.items") as Item[]} tone="canvas" />
      <TrustSection />
      <ItemGrid title={t("practical.title")} items={t.raw("practical.items") as Item[]} tone="canvas" />
      <div className="pt-20 md:pt-24" />
      <CtaSection title={t("cta.title")} lead={t("cta.lead")} primary={{ label: b("cta.demo"), href: "/demo" }} secondary={{ label: b("cta.presentation"), href: "/contact" }} />
    </>
  );
}

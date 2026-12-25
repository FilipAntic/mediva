import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check, Play } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductScreen, type ScreenKey } from "@/components/product/screens";
import { PageHero } from "@/components/marketing/blocks";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";
import { RelatedLinks } from "@/components/marketing/related-links";
import { cn } from "@/lib/utils";
import { START_FREE_HREF } from "@/content/plans";

export async function generateMetadata({ params }: PageProps<"/[locale]/solutions/dental-clinics">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "dentalPage" });
  return pageMetadata({ locale, href: "/solutions/dental-clinics", title: t("meta.title"), description: t("meta.description") });
}

export default async function DentalPage({ params }: PageProps<"/[locale]/solutions/dental-clinics">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("dentalPage");
  const nav = await getTranslations("nav");
  const b = await getTranslations("brand");
  const types = t.raw("types.items") as { title: string; body: string; points: string[] }[];
  const day = t.raw("day.steps") as { time: string; title: string; body: string; screen: ScreenKey }[];
  const onboarding = t.raw("onboarding.steps") as { title: string; body: string }[];
  const faq = t.raw("faq") as { q: string; a: string }[];
  return (
    <>
      <JsonLd data={faqLd(faq)} />
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("dental"), href: "/solutions/dental-clinics" }]}>
        <Link href="/demo" className={buttonVariants({ size: "lg" })}><Play className="fill-current" />{b("cta.demo")}</Link>
        <Link href="/contact" className={buttonVariants({ variant: "secondary", size: "lg" })}>{b("cta.presentation")}</Link>
      </PageHero>
      <Section tone="white" className="pt-6 md:pt-10">
        <SectionHeading title={t("types.title")} />
        <Stagger as="ul" className="mt-10 grid gap-5 md:grid-cols-3">
          {types.map((x) => (
            <StaggerItem as="li" key={x.title} className="rounded-card border border-line p-6">
              <h3 className="text-xl font-bold">{x.title}</h3>
              <p className="mt-2 text-muted">{x.body}</p>
              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {x.points.map((p) => <li key={p} className="flex gap-2 text-[0.9375rem]"><Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{p}</li>)}
              </ul>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <Section tone="canvas">
        <SectionHeading title={t("day.title")} />
        <ol className="mt-12 space-y-14">
          {day.map((s, i) => (
            <Reveal as="li" key={s.title} className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
              <div className={cn(i % 2 === 1 && "md:order-2")}>
                <p className="text-sm font-bold uppercase tracking-wider text-teal-ink">{s.time}</p>
                <h3 className="mt-2 text-2xl font-bold">{s.title}</h3>
                <p className="mt-2 text-lg leading-relaxed text-muted">{s.body}</p>
              </div>
              <ProductScreen k={s.screen} label={s.title} sidebar={false} className={cn(i % 2 === 1 && "md:order-1")} />
            </Reveal>
          ))}
        </ol>
      </Section>
      <Section tone="white">
        <SectionHeading title={t("onboarding.title")} lead={t("onboarding.lead")} />
        <ol className="mt-10 grid gap-4 md:grid-cols-5">
          {onboarding.map((s, i) => (
            <li key={s.title} className="rounded-card border border-line p-5">
              <span className="flex size-8 items-center justify-center rounded-full bg-navy font-display text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-4 font-bold leading-snug">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-muted">{t("onboarding.note")}</p>
      </Section>
      <Section tone="canvas">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title={(await getTranslations("home.faq"))("title")} />
          <Faq items={faq} />
        </div>
      </Section>
      <RelatedLinks page="dentalClinics" />
      <CtaSection title={t("cta.title")} lead={t("cta.lead")} primary={{ label: b("cta.demo"), href: { pathname: "/demo", hash: "patient" } }} secondary={{ label: b("cta.startFree"), href: START_FREE_HREF as never }} />
    </>
  );
}

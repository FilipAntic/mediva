import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Info } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { FEATURES, featureBySlug } from "@/content/modules";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { Section, SectionHeading } from "@/components/ui/section";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductScreen, type ScreenKey } from "@/components/product/screens";
import { PageHero } from "@/components/marketing/blocks";
import { FeatureGuides } from "@/components/marketing/related-links";
import { relatedFeatures } from "@/content/related-links";
import { Faq } from "@/components/marketing/faq";
import { CtaSection, toTarget } from "@/components/marketing/cta-section";

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => FEATURES.map((f) => ({ locale, slug: f.slug[locale] })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/features/[slug]">): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const f = featureBySlug(locale, slug);
  if (!f) return {};
  const t = await getTranslations({ locale, namespace: "features" });
  return pageMetadata({
    locale,
    href: { pathname: "/features/[slug]", params: { slug: f.slug[locale] } },
    hrefFor: { sr: { pathname: "/features/[slug]", params: { slug: f.slug.sr } }, en: { pathname: "/features/[slug]", params: { slug: f.slug.en } } },
    title: t(`items.${f.key}.meta.title`),
    description: t(`items.${f.key}.meta.description`),
  });
}

type Item = { title: string; body: string };

export default async function FeaturePage({ params }: PageProps<"/[locale]/features/[slug]">) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const f = featureBySlug(locale, slug);
  if (!f) notFound();
  const tf = await getTranslations("features");
  const tp = await getTranslations("featurePage");
  const b = await getTranslations("brand");
  const k = `items.${f.key}` as const;
  const how = tf.raw(`${k}.how`) as Item[];
  const limits = tf.raw(`${k}.limitations`) as string[];
  const faq = tf.raw(`${k}.faq`) as { q: string; a: string }[];
  const screen = tf(`${k}.screen`) as ScreenKey;
  const name = tf(`${k}.name`);
  const related = relatedFeatures(f.key);
  return (
    <>
      <JsonLd data={faqLd(faq)} />
      <PageHero eyebrow={name} title={tf(`${k}.h1`)} lead={tf(`${k}.intro`)}
        crumbs={[{ name: tp("breadcrumb"), href: "/features" }, { name, href: { pathname: "/features/[slug]", params: { slug } } }]}>
        <Link href={toTarget(tf(`${k}.cta.href`)) as never} className={buttonVariants({ size: "lg" })}>{tf(`${k}.cta.label`)} <ArrowRight /></Link>
        <Link href="/contact" className={buttonVariants({ variant: "secondary", size: "lg" })}>{b("cta.presentation")}</Link>
      </PageHero>
      <Section tone="white" className="pt-0 md:pt-2">
        <Reveal><ProductScreen k={screen} label={tp("visualLabel", { feature: name })} className="mx-auto max-w-4xl" /></Reveal>
        <p className="mx-auto mt-5 flex max-w-4xl flex-wrap items-center gap-3 text-sm text-muted">
          <StatusBadge status="available" /> {tp("statusNote")} · <Link href="/solutions/dental-clinics" className="font-semibold text-teal-ink hover:underline">{tp("forDentists")}</Link>
        </p>
      </Section>
      <Section tone="canvas">
        <SectionHeading title={tp("howTitle")} />
        <Stagger as="ol" className="mt-10 grid gap-4 md:grid-cols-2">
          {how.map((h, i) => (
            <StaggerItem as="li" key={h.title} className="rounded-card border border-line bg-white p-6">
              <span className="font-display text-sm font-bold tabular-nums text-teal-ink">0{i + 1}</span>
              <h3 className="mt-2 text-lg font-bold">{h.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{h.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <Section tone="white">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold md:text-3xl">{tp("useCaseTitle")}</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink/85">{tf(`${k}.useCase`)}</p>
          </div>
          <div className="rounded-panel border border-line bg-canvas p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Info className="size-5 text-teal-ink" aria-hidden />{tp("limitsTitle")}</h2>
            <ul className="mt-4 space-y-3">
              {limits.map((x) => <li key={x} className="flex gap-2.5 text-[0.9375rem] leading-relaxed"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-muted" />{x}</li>)}
            </ul>
          </div>
        </div>
      </Section>
      <Section tone="canvas">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title={tp("faqTitle")} />
          <Faq items={faq} />
        </div>
      </Section>
      <Section tone="white">
        <SectionHeading title={tp("related")} />
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {related.map((r) => (
            <li key={r.key} className="group relative rounded-card border border-line p-5 transition-shadow hover:shadow-lift">
              <span className="flex size-10 items-center justify-center rounded-lg bg-clinical text-navy"><Icon name={r.icon} className="size-5" /></span>
              <h3 className="mt-4 font-bold">
                <Link href={{ pathname: "/features/[slug]", params: { slug: r.slug[locale] } }} className="after:absolute after:inset-0 after:content-['']">{tf(`items.${r.key}.name`)}</Link>
              </h3>
              <p className="mt-1 text-sm text-muted">{tf(`items.${r.key}.h1`)}</p>
            </li>
          ))}
        </ul>
        <FeatureGuides feature={f.key} />
      </Section>
      <CtaSection title={tf(`${k}.cta.title`)} primary={{ label: tf(`${k}.cta.label`), href: toTarget(tf(`${k}.cta.href`)) }} secondary={{ label: b("cta.presentation"), href: "/contact" }} />
    </>
  );
}

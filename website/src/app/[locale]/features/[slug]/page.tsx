import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check, Play } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { FEATURES, featureBySlug } from "@/content/modules";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { Section, SectionHeading } from "@/components/ui/section";
import { Reveal } from "@/components/motion/reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/blocks";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => FEATURES.map((f) => ({ locale, slug: f.slug[locale] })));
}

type Section = { title: string; body: string; points: string[] };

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

export default async function FeaturePage({ params }: PageProps<"/[locale]/features/[slug]">) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const f = featureBySlug(locale, slug);
  if (!f) notFound();
  const t = await getTranslations(`features.items.${f.key}` as "features.items.scheduling");
  const tp = await getTranslations("featurePage");
  const tf = await getTranslations("features");
  const nav = await getTranslations("nav");
  const sections = t.raw("sections") as Section[];
  const faq = t.raw("faq") as { q: string; a: string }[];
  const related = FEATURES.filter((x) => x.key !== f.key).slice(0, 3);
  return (
    <>
      <JsonLd data={faqLd(faq)} />
      <PageHero
        eyebrow={t("name")}
        title={t("h1")}
        lead={t("intro")}
        crumbs={[{ name: tp("breadcrumb"), href: "/features" }, { name: t("name"), href: { pathname: "/features/[slug]", params: { slug } } }]}
      >
        {f.demo && <Link href="/demo" className={buttonVariants({ size: "lg" })}><Play className="fill-current" />{tp("tryDemo")}</Link>}
        <Link href="/contact" className={buttonVariants({ variant: "secondary", size: "lg" })}>{nav("cta")}</Link>
      </PageHero>
      <Section tone="white" className="pt-4 md:pt-8">
        <p className="mb-10 flex flex-wrap items-center gap-3 text-sm text-muted">
          <StatusBadge status="available" /> {tp("statusNote")} ·{" "}
          <Link href="/solutions/dental-clinics" className="font-semibold text-teal-ink hover:underline">{tp("forDentists")}</Link>
        </p>
        <div className="space-y-16 md:space-y-20">
          {sections.map((s, i) => (
            <Reveal key={s.title} className="grid gap-8 md:grid-cols-[0.9fr_1.1fr] md:gap-14">
              <div>
                <span className="font-display text-sm font-bold tabular-nums text-teal-ink">0{i + 1}</span>
                <h2 className="mt-2 text-2xl font-bold md:text-3xl">{s.title}</h2>
              </div>
              <div>
                <p className="text-lg leading-relaxed text-muted">{s.body}</p>
                <ul className="mt-6 space-y-3">
                  {s.points.map((p) => (
                    <li key={p} className="flex gap-3">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-ink"><Check className="size-3" aria-hidden /></span>
                      <span className="text-ink">{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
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
              <span className="flex size-10 items-center justify-center rounded-xl bg-clinical text-navy"><Icon name={r.icon} className="size-5" /></span>
              <h3 className="mt-4 font-bold">
                <Link href={{ pathname: "/features/[slug]", params: { slug: r.slug[locale] } }} className="after:absolute after:inset-0 after:content-['']">{tf(`items.${r.key}.name`)}</Link>
              </h3>
              <ArrowRight className="mt-3 size-4 text-teal-ink transition-transform group-hover:translate-x-0.5" aria-hidden />
            </li>
          ))}
        </ul>
      </Section>
      <CtaSection />
    </>
  );
}

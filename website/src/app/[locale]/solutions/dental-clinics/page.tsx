import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Play } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { FEATURES } from "@/content/modules";
import { buttonVariants } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Section, SectionHeading } from "@/components/ui/section";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { ItemGrid, PageHero } from "@/components/marketing/blocks";
import { VoiceSection } from "@/components/marketing/home-sections";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";

type Item = { title: string; body: string };

export async function generateMetadata({ params }: PageProps<"/[locale]/solutions/dental-clinics">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "dentalPage" });
  return pageMetadata({ locale, href: "/solutions/dental-clinics", title: t("meta.title"), description: t("meta.description") });
}

export default async function DentalPage({ params }: PageProps<"/[locale]/solutions/dental-clinics">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("dentalPage");
  const tf = await getTranslations("features");
  const nav = await getTranslations("nav");
  const day = t.raw("day.steps") as { time: string; role: string; title: string; body: string }[];
  const faq = t.raw("faq") as { q: string; a: string }[];
  return (
    <>
      <JsonLd data={faqLd(faq)} />
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")}
        crumbs={[{ name: nav("solutions"), href: "/solutions" }, { name: t("hero.eyebrow"), href: "/solutions/dental-clinics" }]}>
        <Link href="/demo" className={buttonVariants({ size: "lg" })}><Play className="fill-current" />{nav("demo")}</Link>
        <Link href="/register" className={buttonVariants({ variant: "secondary", size: "lg" })}>{nav("getStarted")} <ArrowRight /></Link>
      </PageHero>
      <ItemGrid title={t("who.title")} items={t.raw("who.items") as Item[]} />
      <Section tone="navy">
        <SectionHeading title={t("day.title")} onDark />
        <Stagger as="ol" className="mt-12 space-y-3">
          {day.map((s) => (
            <StaggerItem as="li" key={s.time} className="grid gap-2 rounded-card border border-white/10 bg-white/[0.04] p-5 md:grid-cols-[6rem_9rem_1fr] md:items-baseline md:gap-6">
              <span className="font-display text-2xl font-bold tabular-nums text-teal-300">{s.time}</span>
              <span className="text-sm font-semibold uppercase tracking-wider text-on-navy-muted">{s.role}</span>
              <span><span className="block font-display text-lg font-bold text-white">{s.title}</span><span className="block text-on-navy-muted">{s.body}</span></span>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <Section tone="white">
        <SectionHeading title={t("features.title")} lead={t("features.lead")} />
        <Stagger as="ul" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <StaggerItem as="li" key={f.key} className="group relative rounded-card border border-line p-6 transition-[border-color,box-shadow] hover:border-teal/40 hover:shadow-lift">
              <span className="flex size-11 items-center justify-center rounded-xl bg-clinical text-navy"><Icon name={f.icon} className="size-5" /></span>
              <h3 className="mt-4 text-lg font-bold">
                <Link href={{ pathname: "/features/[slug]", params: { slug: f.slug[locale] } }} className="after:absolute after:inset-0 after:content-['']">{tf(`items.${f.key}.h1`)}</Link>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{tf(`items.${f.key}.meta.description`)}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <VoiceSection />
      <ItemGrid title={t("local.title")} items={t.raw("local.items") as Item[]} cols={4} />
      <ItemGrid title={t("onboarding.title")} lead={t("onboarding.lead")} items={t.raw("onboarding.steps") as Item[]} cols={4} tone="canvas" numbered />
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

import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check, Minus } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { productLd } from "@/lib/software-ld";
import { LABORATORY_PATHNAME, startFreeHrefFor } from "@/content/plans";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductScreen, type ScreenKey } from "@/components/product/screens";
import { ItemGrid, PageHero } from "@/components/marketing/blocks";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";
import { RelatedLinks } from "@/components/marketing/related-links";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/solutions/microbiology-laboratories">;

const START_FREE_LABORATORY_HREF = startFreeHrefFor("laboratory");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "labPage" });
  return pageMetadata({ locale, href: LABORATORY_PATHNAME, title: t("meta.title"), description: t("meta.description") });
}

function ScopeList({ title, items, isCovered }: { title: string; items: string[]; isCovered: boolean }) {
  const Mark = isCovered ? Check : Minus;
  return (
    <div className="rounded-card border border-line bg-white p-6">
      <h3 className="text-xl font-bold">{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-[0.9375rem]">
            <Mark className={cn("mt-0.5 size-4 shrink-0", isCovered ? "text-teal-ink" : "text-muted")} aria-hidden />{item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function LaboratoryPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("labPage");
  const nav = await getTranslations("nav");
  const b = await getTranslations("brand");
  const steps = t.raw("flow.steps") as { label: string; title: string; body: string; screen: ScreenKey }[];
  const details = t.raw("details.items") as { title: string; body: string }[];
  const plans = t.raw("plans.items") as { name: string; price: string; points: string[] }[];
  const faq = t.raw("faq") as { q: string; a: string }[];
  return (
    <>
      <JsonLd data={[await productLd({ locale, description: t("meta.description"), audience: "laboratory" }), faqLd(faq)]} />
      <PageHero
        eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")}
        crumbs={[{ name: nav("solutions"), href: "/solutions" }, { name: t("crumb"), href: LABORATORY_PATHNAME }]}
      >
        <Link href={START_FREE_LABORATORY_HREF as never} className={buttonVariants({ size: "lg" })}>{t("tryFree")}</Link>
        <Link href="/contact" className={buttonVariants({ variant: "secondary", size: "lg" })}>{b("cta.presentation")}</Link>
      </PageHero>
      <Section tone="canvas">
        <SectionHeading title={t("flow.title")} lead={t("flow.lead")} />
        <ol className="mt-12 space-y-14">
          {steps.map((step, i) => (
            <Reveal as="li" key={step.title} className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
              <div className={cn(i % 2 === 1 && "md:order-2")}>
                <p className="text-sm font-bold uppercase tracking-wider text-teal-ink">{step.label}</p>
                <h3 className="mt-2 text-2xl font-bold">{step.title}</h3>
                <p className="mt-2 text-lg leading-relaxed text-muted">{step.body}</p>
              </div>
              <ProductScreen k={step.screen} label={step.title} sidebar={false} className={cn(i % 2 === 1 && "md:order-1")} />
            </Reveal>
          ))}
        </ol>
      </Section>
      <ItemGrid title={t("details.title")} lead={t("details.lead")} items={details} />
      <Section tone="canvas" id="obuhvat">
        <SectionHeading title={t("scope.title")} lead={t("scope.lead")} />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <ScopeList title={t("scope.covered.title")} items={t.raw("scope.covered.items") as string[]} isCovered />
          <ScopeList title={t("scope.notCovered.title")} items={t.raw("scope.notCovered.items") as string[]} isCovered={false} />
        </div>
      </Section>
      <Section tone="white">
        <SectionHeading title={t("plans.title")} lead={t("plans.lead")} />
        <Stagger as="ul" className="mt-10 grid gap-5 md:grid-cols-3">
          {plans.map((plan) => (
            <StaggerItem as="li" key={plan.name} className="rounded-card border border-line p-6">
              <h3 className="text-xl font-bold">{plan.name}</h3>
              <p className="mt-1 text-lg font-semibold text-teal-ink">{plan.price}</p>
              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {plan.points.map((point) => <li key={point} className="flex gap-2 text-[0.9375rem]"><Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{point}</li>)}
              </ul>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
      <Section tone="canvas">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title={(await getTranslations("home.faq"))("title")} />
          <Faq items={faq} />
        </div>
      </Section>
      <RelatedLinks page="laboratories" />
      <CtaSection title={t("cta.title")} lead={t("cta.lead")} primary={{ label: t("tryFree"), href: START_FREE_LABORATORY_HREF as never }} secondary={{ label: b("cta.presentation"), href: "/contact" }} />
    </>
  );
}

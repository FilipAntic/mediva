import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { CLINIC_LANDING as page, CLINIC_LANDING_PATHNAME, campaignSignupHref, campaignSourceFromUtm } from "@/content/clinic-landing";
import { TrackedDemoLink, TrackedSignupLink } from "@/components/analytics/tracked-links";
import { ItemGrid, PageHero } from "@/components/marketing/blocks";
import { MiniScreen } from "@/components/product/screens";
import { Faq } from "@/components/marketing/faq";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";

type Props = PageProps<"/[locale]/for-clinics">;

/**
 * Campaign landing page: Serbian only, never indexed (see content/clinic-landing.ts).
 * Rendered per request: the sign-up link carries the ad network named by the visit's utm_source.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  if (locale !== "sr") return {};
  return pageMetadata({
    locale,
    href: CLINIC_LANDING_PATHNAME,
    hrefFor: { sr: CLINIC_LANDING_PATHNAME },
    title: page.meta.title,
    description: page.meta.description,
    absoluteTitle: true,
    noindex: true,
  });
}

export default async function ClinicLandingPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  if (locale !== "sr") notFound();
  setRequestLocale(locale);
  const signupHref = campaignSignupHref(campaignSourceFromUtm((await searchParams).utm_source));

  return (
    <>
      <PageHero eyebrow={page.hero.eyebrow} title={page.hero.title} lead={page.hero.lead}>
        <TrackedSignupLink href={signupHref} placement="landing_hero" className={buttonVariants({ variant: "primary", size: "lg" })}>
          {page.hero.startFree} <ArrowRight />
        </TrackedSignupLink>
        <TrackedDemoLink placement="landing_hero" className={buttonVariants({ variant: "secondary", size: "lg" })}>{page.hero.demo}</TrackedDemoLink>
        <ul className="flex w-full flex-wrap gap-x-5 gap-y-2 pt-2 text-sm text-muted">
          {page.hero.trust.map((item) => (
            <li key={item} className="flex items-center gap-1.5"><Check className="size-4 text-teal-ink" aria-hidden />{item}</li>
          ))}
        </ul>
      </PageHero>

      <ItemGrid title={page.problems.title} items={[...page.problems.items]} tone="canvas" />
      <Section tone="white">
        <SectionHeading title={page.features.title} />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {page.features.items.map((feature) => (
            <li key={feature.title} className="flex flex-col rounded-card border border-line bg-white p-5">
              <MiniScreen k={feature.screen} label={`${feature.title}: primer ekrana u aplikaciji`} />
              <h3 className="mt-5 text-lg font-bold">{feature.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{feature.body}</p>
            </li>
          ))}
        </ul>
      </Section>
      <ItemGrid title={page.steps.title} items={[...page.steps.items]} tone="canvas" numbered />

      <Section tone="white">
        <SectionHeading title={page.plans.title} />
        <ul className="mt-10 grid gap-5 md:grid-cols-2">
          {page.plans.items.map((plan, i) => (
            <li key={plan.title} className={cn("rounded-card border p-6", i === 1 ? "border-navy ring-1 ring-navy" : "border-line")}>
              <h3 className="text-lg font-bold">{plan.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{plan.body}</p>
            </li>
          ))}
        </ul>
        <Link href="/pricing" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-ink hover:underline">
          {page.plans.allPlans} <ArrowRight className="size-4" aria-hidden />
        </Link>
        <p className="mt-8 flex gap-2.5 rounded-card bg-clinical p-4 text-sm leading-relaxed text-ink">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />
          <span><strong>{page.privacy.title}.</strong> {page.privacy.body}</span>
        </p>
      </Section>

      <Section tone="canvas">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title="Česta pitanja" />
          <Faq items={[...page.faq]} />
        </div>
      </Section>

      <section className="bg-white px-4 py-20 md:py-24">
        <div className="mx-auto flex max-w-[76rem] flex-col items-start justify-between gap-6 rounded-[1.5rem] bg-navy px-6 py-12 md:flex-row md:items-center md:px-12">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-white md:text-3xl">{page.cta.title}</h2>
            <p className="mt-3 text-on-navy-muted">{page.cta.lead}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <TrackedSignupLink href={signupHref} placement="landing_footer" className={buttonVariants({ variant: "light", size: "lg" })}>
              {page.cta.startFree} <ArrowRight />
            </TrackedSignupLink>
            <Link href="/contact" className={buttonVariants({ variant: "outlineLight", size: "lg" })}>{page.cta.presentation}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

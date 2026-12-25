import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check, Minus, ShieldCheck } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { faqLd } from "@/lib/structured-data";
import { productLd } from "@/lib/software-ld";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/section";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHero } from "@/components/marketing/blocks";
import { Faq } from "@/components/marketing/faq";
import { CtaSection } from "@/components/marketing/cta-section";
import { RelatedLinks } from "@/components/marketing/related-links";
import { PUBLIC_PLANS, SIGNUP_URL, START_FREE_HREF, type PlanKey } from "@/content/plans";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "pricing" });
  return pageMetadata({ locale, href: "/pricing", title: t("meta.title"), description: t("meta.description") });
}

type PlanCopy = { name: string; tagline: string; audience: string; features: string[]; limits: string[]; cta: string };

/** Prices come from content/plans.ts (mirrors the app's enforced catalog); texts from messages. */
export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("pricing");
  const nav = await getTranslations("nav");
  const plans = t.raw("plans") as Record<PlanKey, PlanCopy>;
  const how = t.raw("how.items") as { title: string; body: string }[];
  const faq = t.raw("faq") as { q: string; a: string }[];
  const fmt = new Intl.NumberFormat(locale === "sr" ? "sr-Latn-RS" : "en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  const cta = (key: PlanKey, label: string, highlighted?: boolean) => {
    // Long labels wrap on phones instead of widening the card.
    const cls = cn(buttonVariants({ variant: highlighted ? "primary" : "secondary", className: "h-auto min-h-11 w-full whitespace-normal py-2.5 text-center" }));
    if (key === "business") return <Link href="/contact" className={cls}>{label}</Link>;
    return <Link href={START_FREE_HREF as never} className={cls}>{label} <ArrowRight /></Link>;
  };

  return (
    <>
      <JsonLd data={[await productLd({ locale, description: t("meta.description"), audience: "dental" }), faqLd(faq)]} />
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("pricing"), href: "/pricing" }]} />

      <Section tone="white" className="pt-4 md:pt-8">
        <ul className="grid gap-5 lg:grid-cols-[1fr_1.08fr_0.92fr] lg:items-stretch">
          {PUBLIC_PLANS.map((p) => {
            const c = plans[p.key];
            return (
              <li
                key={p.key}
                className={cn(
                  "relative flex min-w-0 flex-col rounded-panel border p-6 md:p-7",
                  p.highlighted ? "border-navy bg-white shadow-lift ring-1 ring-navy" : p.key === "business" ? "border-line bg-canvas/60" : "border-line bg-white",
                )}
              >
                {p.highlighted && <span className="absolute -top-3 left-6 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">{t("recommended")}</span>}
                <h2 className="text-xl font-bold">{c.name}</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">{c.audience}</p>
                <p className="mt-5 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-extrabold tracking-tight">{p.priceMonthlyEur === null ? t("custom") : fmt.format(p.priceMonthlyEur)}</span>
                  {p.priceMonthlyEur !== null && <span className="text-sm text-muted">{p.priceMonthlyEur === 0 ? t("forever") : t("perMonth")}</span>}
                </p>
                {p.priceYearlyEur !== undefined && <p className="mt-1 text-sm font-medium text-ink">{t("yearly", { price: fmt.format(p.priceYearlyEur) })}</p>}
                <p className="mt-4 text-[0.9375rem] font-medium leading-relaxed text-ink">{c.tagline}</p>
                <div className="mt-6">{cta(p.key, c.cta, p.highlighted)}</div>
                <h3 className="mt-6 text-xs font-bold uppercase tracking-wider text-muted">{t("includedTitle")}</h3>
                <ul className="mt-3 space-y-2">
                  {c.features.map((f) => <li key={f} className="flex gap-2.5 text-[0.9375rem]"><Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{f}</li>)}
                </ul>
                {c.limits.length > 0 && (
                  <>
                    <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-muted">{t("limitsTitle")}</h3>
                    <ul className="mt-3 space-y-2">
                      {c.limits.map((f) => <li key={f} className="flex gap-2.5 text-[0.9375rem] text-muted"><Minus className="mt-0.5 size-4 shrink-0" aria-hidden />{f}</li>)}
                    </ul>
                  </>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-8 flex gap-2.5 rounded-card bg-clinical p-4 text-sm leading-relaxed text-ink"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{t("security")}</p>
        {!SIGNUP_URL && <p className="mt-4 text-sm text-muted">{t("signupSoon")}</p>}
      </Section>

      <Section tone="canvas">
        <SectionHeading title={t("how.title")} />
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {how.map((h, i) => (
            <li key={h.title} className="rounded-card border border-line bg-white p-5">
              <span className="font-display text-sm font-bold text-teal-ink">0{i + 1}</span>
              <h3 className="mt-2 text-base font-bold">{h.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{h.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section tone="white">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.4fr]">
          <SectionHeading title={(await getTranslations("home.faq"))("title")} />
          <Faq items={faq} />
        </div>
      </Section>
      <RelatedLinks page="pricing" tone="canvas" />
      <div className="pt-20 md:pt-24" />
      <CtaSection
        title={t("cta.title")}
        lead={t("cta.lead")}
        // next-intl's Link passes absolute URLs (the app's sign-up) through unchanged.
        primary={{ label: (await getTranslations("brand"))("cta.startFree"), href: START_FREE_HREF as never }}
        secondary={{ label: (await getTranslations("brand"))("cta.tryDemo"), href: "/demo" }}
      />
    </>
  );
}

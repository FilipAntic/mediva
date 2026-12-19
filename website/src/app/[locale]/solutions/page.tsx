import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, FlaskConical } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { ToothIcon } from "@/components/ui/icon";
import { Section, SectionHeading } from "@/components/ui/section";
import { Stagger, StaggerItem, Reveal } from "@/components/motion/reveal";
import { PageHero } from "@/components/marketing/blocks";
import { ScreenBody } from "@/components/product/screens";
import { MiniOdontogram } from "@/components/product/mini-odontogram";

export async function generateMetadata({ params }: PageProps<"/[locale]/solutions">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "solutions.meta" });
  return pageMetadata({ locale, href: "/solutions", title: t("title"), description: t("description") });
}

export default async function SolutionsPage({ params }: PageProps<"/[locale]/solutions">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("solutions");
  const nav = await getTranslations("nav");
  const future = t.raw("future.items") as { title: string; body: string }[];
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("solutions"), href: "/solutions" }]} />
      <Section tone="white" className="pt-4 md:pt-8">
        <Reveal className="group relative grid overflow-hidden rounded-panel border border-line bg-white shadow-soft transition-shadow hover:shadow-lift md:grid-cols-[1.2fr_1fr]">
          <div className="p-8 md:p-10">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-xl bg-navy text-white"><ToothIcon className="size-6" /></span>
              <StatusBadge status="available" />
            </div>
            <h2 className="mt-6 text-3xl font-bold">
              <Link href="/solutions/dental-clinics" className="after:absolute after:inset-0 after:content-['']">{t("dental.title")}</Link>
            </h2>
            <p className="mt-3 max-w-lg text-lg leading-relaxed text-muted">{t("dental.body")}</p>
            <span className={buttonVariants({ className: "mt-8" })}>{t("dental.cta")} <ArrowRight /></span>
          </div>
          <div aria-hidden className="relative hidden items-center justify-center bg-clinical p-10 md:flex">
            <div className="w-full max-w-xs rounded-xl border border-line bg-white p-5 shadow-lift">
              <MiniOdontogram marks={{ 36: "active", 16: "treated", 46: "treated", 24: "planned", 11: "treated" }} />
            </div>
          </div>
        </Reveal>
        <Reveal className="group relative mt-6 grid overflow-hidden rounded-panel border border-line bg-white shadow-soft transition-shadow hover:shadow-lift md:grid-cols-[1.2fr_1fr]">
          <div className="p-8 md:p-10">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-xl bg-navy text-white"><FlaskConical className="size-6" aria-hidden /></span>
              <StatusBadge status="available" />
            </div>
            <h2 className="mt-6 text-3xl font-bold">
              <Link href="/solutions/microbiology-laboratories" className="after:absolute after:inset-0 after:content-['']">{t("laboratory.title")}</Link>
            </h2>
            <p className="mt-3 max-w-lg text-lg leading-relaxed text-muted">{t("laboratory.body")}</p>
            <span className={buttonVariants({ className: "mt-8" })}>{t("laboratory.cta")} <ArrowRight /></span>
          </div>
          <div aria-hidden className="relative hidden items-center justify-center bg-clinical p-10 md:flex">
            <div className="w-full max-w-sm overflow-hidden rounded-xl border border-line bg-white shadow-lift"><ScreenBody k="labProtocol" /></div>
          </div>
        </Reveal>
      </Section>
      <Section tone="canvas">
        <SectionHeading title={t("future.title")} lead={t("future.lead")} />
        <Stagger as="ul" className="mt-10 grid gap-4 sm:grid-cols-3">
          {future.map((f) => (
            <StaggerItem as="li" key={f.title} className="rounded-card border border-dashed border-line-strong bg-white/70 p-6">
              <StatusBadge status="planned" />
              <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{f.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
        <Link href="/contact" className={buttonVariants({ variant: "secondary", className: "mt-10" })}>{t("future.cta")} <ArrowRight /></Link>
      </Section>
    </>
  );
}

import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check, Play } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL } from "@/lib/site";
import { START_FREE_HREF } from "@/content/plans";
import { buttonVariants } from "@/components/ui/button";
import { PageHero } from "@/components/marketing/blocks";
import { LeadForm } from "@/components/forms/lead-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "contact" });
  return pageMetadata({ locale, href: "/contact", title: t("meta.title"), description: t("meta.description") });
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const footer = await getTranslations("footer");
  const b = await getTranslations("brand");
  const items = t.raw("aside.items") as string[];
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: footer("contact"), href: "/contact" }]} />
      <div className="container-page grid gap-10 pb-24 lg:grid-cols-[1.5fr_1fr]">
        <div className="relative rounded-panel border border-line bg-white p-6 shadow-soft md:p-8"><LeadForm defaultType="demo" /></div>
        <aside className="space-y-6">
          <div className="rounded-panel border border-teal/30 bg-clinical p-6">
            <h2 className="text-lg font-bold">{t("start.title")}</h2>
            <p className="mt-2 text-sm text-muted">{t("start.body")}</p>
            <Link href={START_FREE_HREF as never} className={buttonVariants({ size: "sm", className: "mt-4" })}>{b("cta.startFree")} <ArrowRight /></Link>
          </div>
          <div className="rounded-panel border border-line bg-canvas p-6">
            <h2 className="text-lg font-bold">{t("aside.title")}</h2>
            <ul className="mt-4 space-y-3 text-[0.9375rem]">
              {items.map((i) => <li key={i} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{i}</li>)}
            </ul>
            {CONTACT_EMAIL && <p className="mt-5 border-t border-line pt-4 text-sm">{t("aside.email")}: <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-teal-ink underline">{CONTACT_EMAIL}</a></p>}
          </div>
          <div className="rounded-panel bg-navy p-6 text-on-navy">
            <h2 className="text-lg font-bold text-white">{t("aside.demoTitle")}</h2>
            <p className="mt-2 text-sm text-on-navy-muted">{t("aside.demoBody")}</p>
            <Link href="/demo" className={buttonVariants({ variant: "light", size: "sm", className: "mt-5" })}><Play className="fill-current" />{b("cta.demo")} <ArrowRight /></Link>
          </div>
        </aside>
      </div>
    </>
  );
}

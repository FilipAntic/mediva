import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Info } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { buttonVariants } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/marketing/blocks";
import { DemoLoader } from "@/components/demo/demo-loader";
import { START_FREE_HREF } from "@/content/plans";

export async function generateMetadata({ params }: PageProps<"/[locale]/demo">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "demo" });
  return pageMetadata({ locale, href: "/demo", title: t("meta.title"), description: t("meta.description") });
}

export default async function DemoPage({ params }: PageProps<"/[locale]/demo">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("demo");
  const nav = await getTranslations("nav");
  const notes = t.raw("hero.notes") as string[];
  return (
    <>
      <section className="bg-gradient-to-b from-clinical/80 to-canvas">
        <div className="container-page pb-8 pt-10 md:pt-14">
          <Breadcrumbs items={[{ name: nav("demo"), href: "/demo" }]} />
          <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <div>
              <p className="mb-3 inline-flex rounded-full bg-amber-soft px-3 py-1 text-xs font-bold text-amber-ink">{t("hero.badge")}</p>
              <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">{t("hero.title")}</h1>
              <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{t("hero.lead")}</p>
            </div>
            <ul className="space-y-2 rounded-card border border-line bg-white/80 p-4 text-sm text-muted">
              {notes.map((n) => <li key={n} className="flex gap-2"><Info className="mt-0.5 size-4 shrink-0 text-teal-ink" aria-hidden />{n}</li>)}
            </ul>
          </div>
        </div>
      </section>
      <section className="bg-canvas pb-16">
        <div className="container-page">
          <nav aria-label={t("explore.title")} className="mb-6">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted">{t("explore.title")}</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(["dashboard", "calendar", "patient", "odontogram", "voice", "insights"] as const).map((k) => (
                <li key={k}>
                  <a href={`#${k}`} className="flex h-full gap-2 rounded-lg border border-line bg-white px-3 py-2.5 text-sm hover:border-navy/30">
                    <span className="font-semibold text-ink">{t(`nav.${k}`)}</span>
                    <span className="text-muted">— {t(`explore.items.${k}`)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <DemoLoader />
          <noscript><p className="mt-4 text-sm text-muted">{t("loading")}</p></noscript>
        </div>
      </section>
      <section className="bg-white py-16">
        <div className="container-page flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold md:text-3xl">{t("contextCta.title")}</h2>
            
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={START_FREE_HREF as never} className={buttonVariants({ size: "lg" })}>{(await getTranslations("brand"))("cta.startFree")} <ArrowRight /></Link>
            <Link href="/contact" className={buttonVariants({ variant: "secondary", size: "lg" })}>{t("contextCta.button")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

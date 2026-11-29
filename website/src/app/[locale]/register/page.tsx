import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { APP_URL } from "@/lib/site";
import { buttonVariants } from "@/components/ui/button";
import { PageHero } from "@/components/marketing/blocks";
import { LeadForm } from "@/components/forms/lead-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/register">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "register" });
  return pageMetadata({ locale, href: "/register", title: t("meta.title"), description: t("meta.description") });
}

export default async function RegisterPage({ params }: PageProps<"/[locale]/register">) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("register");
  const nav = await getTranslations("nav");
  const steps = t.raw("steps.items") as { title: string; body: string }[];
  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} lead={t("hero.lead")} crumbs={[{ name: nav("getStarted"), href: "/register" }]} />
      <div className="container-page grid gap-10 pb-24 lg:grid-cols-[1.5fr_1fr]">
        <div className="relative rounded-panel border border-line bg-white p-6 shadow-soft md:p-8"><LeadForm defaultType="early" /></div>
        <aside className="space-y-6">
          <div className="rounded-panel border border-line bg-canvas p-6">
            <h2 className="text-lg font-bold">{t("steps.title")}</h2>
            <ol className="mt-4 space-y-4">
              {steps.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{i + 1}</span>
                  <span><span className="block font-semibold">{s.title}</span><span className="block text-sm text-muted">{s.body}</span></span>
                </li>
              ))}
            </ol>
          </div>
          {APP_URL && (
            <div className="rounded-panel border border-line p-6">
              <h2 className="text-lg font-bold">{t("existing.title")}</h2>
              <p className="mt-1 text-sm text-muted">{t("existing.body")}</p>
              <a href={`${APP_URL}/login`} className={buttonVariants({ variant: "secondary", size: "sm", className: "mt-4" })}>{t("existing.cta")}</a>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

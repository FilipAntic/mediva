import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/marketing/legal-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "legal" });
  return pageMetadata({ locale, href: "/terms", title: t("terms.meta.title"), description: t("terms.meta.description") });
}

export default async function Page({ params }: PageProps<"/[locale]/terms">) {
  setRequestLocale((await params).locale as Locale);
  return <LegalPage kind="terms" />;
}

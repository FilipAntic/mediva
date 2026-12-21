import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { CONTACT_EMAIL, GA_MEASUREMENT_ID, SITE_URL } from "@/lib/site";
import { organizationLd, websiteLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { ConsentBanner } from "@/components/analytics/consent-banner";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { MotionProvider } from "@/components/motion/motion-provider";
import { inter, manrope } from "../fonts";
import "../globals.css";
import { Analytics } from "@vercel/analytics/next";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = { themeColor: "#153B53", width: "device-width", initialScale: 1 };

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as "sr" | "en", namespace: "meta" });
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t("defaultTitle"), template: t("titleTemplate") },
    description: t("defaultDescription"),
    applicationName: "Mediva",
    formatDetection: { telephone: false, email: false, address: false },
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
      other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } : undefined,
    },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const brand = await getTranslations({ locale, namespace: "brand" });
  return (
    <html lang={locale === "sr" ? "sr-Latn" : "en"} className={`${inter.variable} ${manrope.variable}`}>
      <body className="flex min-h-dvh flex-col">
        {/* On every page, so articles and other pages can name Mediva as publisher by @id. */}
        <JsonLd data={[organizationLd({ description: brand("description"), contactEmail: CONTACT_EMAIL }), websiteLd(locale)]} />
        <NextIntlClientProvider>
          <MotionProvider>
            <Header />
            <main id="main" className="flex-1">{children}</main>
            <Footer />
          </MotionProvider>
          {GA_MEASUREMENT_ID && (
            <>
              <GoogleAnalytics measurementId={GA_MEASUREMENT_ID} />
              <ConsentBanner />
            </>
          )}
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}

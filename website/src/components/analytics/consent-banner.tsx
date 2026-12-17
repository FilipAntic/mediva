"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { saveAnalyticsConsent } from "@/lib/analytics-consent";
import { useAnalyticsConsent } from "./use-analytics-consent";

/** Asks once about analytics cookies. Both answers look the same, so refusing is as easy as accepting. */
export function ConsentBanner() {
  const t = useTranslations("cookieConsent");
  const consent = useAnalyticsConsent();
  if (consent !== null) return null;
  return (
    <section
      aria-label={t("title")}
      className="fixed inset-x-3 bottom-3 z-50 rounded-2xl border border-line bg-white p-4 shadow-[0_12px_40px_-12px_rgb(21_59_83/0.35)] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-sm sm:p-5"
    >
      <p className="text-sm leading-relaxed text-ink">
        {t("body")}{" "}
        <Link href="/privacy" className="font-semibold text-navy underline underline-offset-2">{t("privacyLink")}</Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" onClick={() => saveAnalyticsConsent("denied")}>{t("decline")}</Button>
        <Button variant="secondary" size="sm" onClick={() => saveAnalyticsConsent("granted")}>{t("accept")}</Button>
      </div>
    </section>
  );
}

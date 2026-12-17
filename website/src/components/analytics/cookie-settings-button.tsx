"use client";

import { useTranslations } from "next-intl";
import { clearAnalyticsConsent } from "@/lib/analytics-consent";

/** Withdraws the current choice and shows the banner again. */
export function CookieSettingsButton({ className }: { className?: string }) {
  const t = useTranslations("cookieConsent");
  return <button type="button" className={className} onClick={clearAnalyticsConsent}>{t("settings")}</button>;
}

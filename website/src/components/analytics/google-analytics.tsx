"use client";

import Script from "next/script";
import { useEffect } from "react";
import { deleteGoogleAnalyticsCookies, googleAnalyticsSnippet, setGoogleAnalyticsDisabled } from "@/lib/google-analytics";
import { useAnalyticsConsent } from "./use-analytics-consent";

/** Loads Google Analytics only with consent; when consent is refused or withdrawn, stops it and deletes its cookies. */
export function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  const consent = useAnalyticsConsent();
  const isGranted = consent === "granted";

  useEffect(() => {
    if (consent === "unknown") return;
    setGoogleAnalyticsDisabled(measurementId, !isGranted);
    if (!isGranted) deleteGoogleAnalyticsCookies();
  }, [consent, isGranted, measurementId]);

  if (!isGranted) return null;
  return (
    <>
      <Script id="google-analytics-init">{googleAnalyticsSnippet(measurementId)}</Script>
      <Script id="google-analytics" src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} />
    </>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { readAnalyticsConsent, subscribeToAnalyticsConsent, type AnalyticsConsent } from "@/lib/analytics-consent";

/** "unknown" while prerendering and hydrating: the choice can only be read in the browser. */
export function useAnalyticsConsent(): AnalyticsConsent | null | "unknown" {
  return useSyncExternalStore<AnalyticsConsent | null | "unknown">(subscribeToAnalyticsConsent, readAnalyticsConsent, () => "unknown");
}

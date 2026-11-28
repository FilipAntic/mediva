"use client";

import { useLocale } from "next-intl";
import { formatDate, formatMoney } from "@/lib/format";

/** Locale-aware money and dates for the demo (Serbian Latin / English). */
export function useDemoFormat() {
  const locale = useLocale();
  return {
    money: (n: number) => formatMoney(locale, n),
    date: (iso: string, style: "short" | "long" | "weekday" = "short") => {
      const d = new Date(`${iso}T12:00:00Z`);
      if (style === "long") return formatDate(locale, d, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      if (style === "weekday") return formatDate(locale, d, { weekday: "short", day: "2-digit", month: "2-digit" });
      return formatDate(locale, d, { day: "2-digit", month: "2-digit", year: "numeric" });
    },
  };
}

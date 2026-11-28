/**
 * Locale-aware formatting. The route locale is "sr" (URLs, messages), but Intl would format "sr" in Cyrillic —
 * the website is in Serbian LATIN, so formatting always uses "sr-Latn-RS". English uses en-GB (day-month order).
 * Prepared for a future "sr-Cyrl" locale.
 */
export function intlLocale(locale: string) {
  if (locale === "sr" || locale === "sr-Latn") return "sr-Latn-RS";
  if (locale === "sr-Cyrl") return "sr-Cyrl-RS";
  return "en-GB";
}

export function formatDate(locale: string, d: Date, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: "UTC", ...opts }).format(d);
}

export function formatMoney(locale: string, n: number, currency = "RSD") {
  return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
}

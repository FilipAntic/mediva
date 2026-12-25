/**
 * Phone numbers for chat links and messaging APIs (WhatsApp, Viber): international digits without "+".
 */
const SERBIA_COUNTRY_CODE = "381";

/**
 * A phone number as international digits: "064 123 4567" → "381641234567",
 * "+381 64…" / "00381 64…" kept. Null when it is not a plausible number.
 */
export function toInternationalDigits(phone: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) { /* already international */ }
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = SERBIA_COUNTRY_CODE + digits.slice(1);
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

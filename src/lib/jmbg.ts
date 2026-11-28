/**
 * JMBG (Jedinstveni matični broj građana) validation.
 * Format: DDMMYYYRRBBBK — 13 digits, K is a mod-11 checksum.
 */
export function isValidJmbg(value: string): boolean {
  if (!/^\d{13}$/.test(value)) return false;
  const d = value.split("").map(Number);
  const w = [7, 6, 5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = w.reduce((acc, weight, i) => acc + weight * d[i], 0);
  let k = 11 - (sum % 11);
  if (k > 9) k = 0;
  if (k !== d[12]) return false;
  const day = Number(value.slice(0, 2));
  const month = Number(value.slice(2, 4));
  return day >= 1 && day <= 31 && month >= 1 && month <= 12;
}

/** Date of birth encoded in a JMBG (YYY: 9xx → 19xx, 0xx → 20xx). Returns null if implausible. */
export function jmbgBirthDate(value: string): string | null {
  if (!/^\d{13}$/.test(value)) return null;
  const dd = value.slice(0, 2);
  const mm = value.slice(2, 4);
  const yyy = Number(value.slice(4, 7));
  const year = yyy >= 800 ? 1000 + yyy : 2000 + yyy;
  const iso = `${year}-${mm}-${dd}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
  return iso;
}

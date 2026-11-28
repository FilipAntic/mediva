/**
 * Money helpers. Amounts are stored as DECIMAL(12,2) and handled as strings / integer "para"
 * (1/100) in calculations, so results are exact (no floating-point drift).
 */

/** Parse a user-entered amount ("1.500,50", "1500.5", "1 500") → canonical "1500.50", or null if invalid. */
export function parseAmount(input: string | null | undefined): string | null {
  if (input == null) return null;
  let s = String(input).trim().replace(/\s| /g, "").replace(/(rsd|din\.?|€|eur)$/i, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return `${BigInt(whole).toString()}.${frac.padEnd(2, "0")}`;
}

/** Decimal-like value (Prisma.Decimal, string, number) → integer para. */
export function toPara(value: { toString(): string } | string | number | null | undefined): bigint {
  if (value == null) return BigInt(0);
  const s = typeof value === "number" ? value.toFixed(2) : value.toString();
  const neg = s.startsWith("-");
  const [whole, frac = ""] = (neg ? s.slice(1) : s).split(".");
  const para = BigInt(whole || "0") * BigInt(100) + BigInt((frac + "00").slice(0, 2));
  return neg ? -para : para;
}

/** Integer para → "1234.56" */
export function fromPara(para: bigint): string {
  const neg = para < BigInt(0);
  const abs = neg ? -para : para;
  const whole = abs / BigInt(100);
  const frac = (abs % BigInt(100)).toString().padStart(2, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

export function sumPara(values: Iterable<{ toString(): string } | string | number | null | undefined>): bigint {
  let total = BigInt(0);
  for (const v of values) total += toPara(v);
  return total;
}

/** Format for display, e.g. "1.500,00 RSD". */
export function formatMoney(value: { toString(): string } | string | number | bigint | null | undefined, currency = "RSD"): string {
  if (value == null) return "—";
  const str = typeof value === "bigint" ? fromPara(value) : typeof value === "number" ? value.toFixed(2) : value.toString();
  const n = Number(str);
  return new Intl.NumberFormat("sr-Latn-RS", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

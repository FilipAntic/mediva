/**
 * Pricing plans. PRICES ARE NOT DECIDED: `price` stays null until approved, and the page then shows the localized
 * "price" text instead. When prices are set, fill monthly/annual (RSD, excl. VAT unless stated) — the billing toggle
 * appears automatically and nothing in the layout changes.
 */
export type PlanKey = "earlyAccess" | "standard" | "multi";

export interface Plan {
  key: PlanKey;
  available: boolean;
  highlighted?: boolean;
  price: { monthly: number; annual: number } | null;
  cta: "/register" | "/contact";
}

export const PLANS: Plan[] = [
  { key: "earlyAccess", available: true, highlighted: true, price: null, cta: "/register" },
  { key: "standard", available: false, price: null, cta: "/contact" },
  { key: "multi", available: false, price: null, cta: "/contact" },
];

export const HAS_PUBLIC_PRICES = PLANS.some((p) => p.price !== null);

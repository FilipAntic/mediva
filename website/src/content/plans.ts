/**
 * Plans shown on the public pricing page. Numbers MUST match the app's plan catalog (../src/server/plans.ts),
 * which is what is actually enforced. Change both together. Texts live in messages/*.json → pricing.plans.
 *
 * Commercial terms are hypotheses (owner decision pending): VAT treatment, billing, annual price, final limits.
 */
export type PlanKey = "free" | "pro" | "business";

export interface PublicPlan {
  key: PlanKey;
  /** EUR per clinic per month; null = custom. */
  priceMonthlyEur: number | null;
  highlighted?: boolean;
}

export const PUBLIC_PLANS: PublicPlan[] = [
  { key: "free", priceMonthlyEur: 0 },
  { key: "pro", priceMonthlyEur: 12, highlighted: true },
  { key: "business", priceMonthlyEur: null },
];

/** Self-registration in the app. When unset (registration not live), "start free" leads to the request form. */
export const SIGNUP_URL = process.env.NEXT_PUBLIC_SIGNUP_URL || null;

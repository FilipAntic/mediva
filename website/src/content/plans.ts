/**
 * Plans shown on the public pricing page. Numbers MUST match the app's plan catalog (../src/server/plans.ts),
 * which is what is actually enforced. Change both together. Texts live in messages/*.json → pricing.plans.
 *
 * Commercial terms (owner decision 2026-12-04): Free + Pro €20/month or €220/year,
 * up to 3 dentists in Pro; larger practices on request.
 */
export type PlanKey = "free" | "pro" | "business";

export interface PublicPlan {
  key: PlanKey;
  /** EUR per clinic per month; null = custom. */
  priceMonthlyEur: number | null;
  /** EUR per clinic per year when paid yearly (one month free), if offered. */
  priceYearlyEur?: number;
  highlighted?: boolean;
}

export const PUBLIC_PLANS: PublicPlan[] = [
  { key: "free", priceMonthlyEur: 0 },
  { key: "pro", priceMonthlyEur: 20, priceYearlyEur: 220, highlighted: true },
  { key: "business", priceMonthlyEur: null },
];

/** Self-registration in the app. When unset (local development), "start free" leads to the contact form. */
export const SIGNUP_URL = process.env.NEXT_PUBLIC_SIGNUP_URL || null;

/** Target of every "start free" button: the app's sign-up page. */
export const START_FREE_HREF = SIGNUP_URL ?? "/contact";

export type SignupAudience = "dental" | "laboratory";

/** Page for microbiology laboratories; "start free" on it opens the sign-up with a laboratory preselected. */
export const LABORATORY_PATHNAME = "/solutions/microbiology-laboratories" as const;
/** Read by the app: ../src/lib/institution.ts (LABORATORY_SIGNUP_PARAM). */
const LABORATORY_SIGNUP_QUERY = "za=laboratorija";

export function startFreeHrefFor(audience: SignupAudience, signupUrl: string | null = SIGNUP_URL): string {
  if (!signupUrl) return "/contact";
  if (audience === "dental") return signupUrl;
  return `${signupUrl}${signupUrl.includes("?") ? "&" : "?"}${LABORATORY_SIGNUP_QUERY}`;
}

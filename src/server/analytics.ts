import { Prisma } from "@prisma/client";
import { prisma } from "./db/client";

/**
 * Product analytics (activation funnel), stored in our own database. Event names and small counters only.
 * NEVER pass patient names, notes, diagnoses or any free text a user typed — props are restricted to
 * short strings, numbers and booleans.
 */
export const PRODUCT_EVENTS = [
  "signup_started",
  "signup_completed",
  "clinic_created",
  "onboarding_completed",
  "first_patient_created",
  "first_appointment_created",
  "first_visit_recorded",
  "free_limit_reached",
  "upgrade_prompt_viewed",
  "upgrade_clicked",
  "upgrade_requested",
  "lab_result_email_requested",
  "plan_changed",
  "subscription_cancelled",
] as const;
export type ProductEventName = (typeof PRODUCT_EVENTS)[number];

type Prop = string | number | boolean | null;

export async function trackEvent(
  event: ProductEventName,
  opts: { tenantId?: string | null; userId?: string | null; props?: Record<string, Prop>; at?: Date } = {},
): Promise<void> {
  const props = opts.props
    ? Object.fromEntries(Object.entries(opts.props).filter(([, v]) => typeof v !== "string" || v.length <= 60))
    : undefined;
  try {
    await prisma.productEvent.create({
      data: { event, tenantId: opts.tenantId ?? null, userId: opts.userId ?? null, props: props ?? Prisma.DbNull, createdAt: opts.at },
    });
  } catch {
    // Analytics must never break the user's action.
    console.error("[analytics] event not recorded", { event });
  }
}

/** Record a "first X" milestone once per clinic. */
export async function trackFirst(event: "first_patient_created" | "first_appointment_created" | "first_visit_recorded", tenantId: string, userId: string) {
  const exists = await prisma.productEvent.findFirst({ where: { event, tenantId }, select: { id: true } });
  if (!exists) await trackEvent(event, { tenantId, userId });
}

"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { requestUpgrade } from "@/server/services/subscription";
import { trackEvent } from "@/server/analytics";
import type { ActionState } from "@/lib/action-state";

export async function requestUpgradeAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await requestUpgrade(ctx, formToObject(fd));
    revalidatePath("/settings/plan");
    return { status: "success", message: "Zahtev je poslat. MEDORA tim će vam se javiti e-mailom da dogovorite prelazak." };
  } catch (e) {
    return toActionError(e);
  }
}

const TRIGGERS = new Set(["patients", "users", "locations", "storageMb", "aiMinutesPerMonth", "finance", "followup", "business", "ai_dictation", "documents", "clinical", "website"]);

/** Analytics for upgrade prompts (event name + which limit only). Silently ignores anything unexpected. */
export async function trackUpgradePromptAction(trigger: string, kind: "viewed" | "clicked"): Promise<void> {
  if (!TRIGGERS.has(trigger) || (kind !== "viewed" && kind !== "clicked")) return;
  try {
    const ctx = await getActionContext();
    await trackEvent(kind === "viewed" ? "upgrade_prompt_viewed" : "upgrade_clicked", { tenantId: ctx.tenantId, userId: ctx.userId, props: { trigger, plan: ctx.plan } });
  } catch {
    // not signed in / no clinic: nothing to record
  }
}

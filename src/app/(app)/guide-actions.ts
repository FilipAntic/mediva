"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { toActionError } from "@/server/action";
import { getActionContext } from "@/server/auth/session";
import { markGuideItemSeen } from "@/server/services/guide";
import { closeTip } from "@/server/services/tips";

/** Remember that the member saw a tip for the first time, or closed a news item or the onboarding list. */
export async function markGuideItemSeenAction(itemKey: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await markGuideItemSeen(ctx, itemKey);
    revalidatePath("/", "layout");
    return { status: "success" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function closeTipAction(tipKey: string, _prev: ActionState): Promise<ActionState> {
  try {
    await closeTip(await getActionContext(), tipKey);
    revalidatePath("/");
    return { status: "success" };
  } catch (e) {
    return toActionError(e);
  }
}

/** "Pokaži mi": the tip has done its job, so it is closed, and the member goes to the feature. */
export async function followTipAction(tipKey: string, _prev: ActionState): Promise<ActionState> {
  try {
    const tip = await closeTip(await getActionContext(), tipKey);
    revalidatePath("/");
    redirect(tip.href);
  } catch (e) {
    return toActionError(e);
  }
}

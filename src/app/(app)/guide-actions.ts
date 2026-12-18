"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { toActionError } from "@/server/action";
import { getActionContext } from "@/server/auth/session";
import { markGuideItemSeen } from "@/server/services/guide";

/** Remember that the member closed a tour, tip, news item or the onboarding list. */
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

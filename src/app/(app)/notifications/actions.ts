"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { toActionError } from "@/server/action";
import { markNotificationsRead } from "@/server/services/followup/tasks";
import type { ActionState } from "@/lib/action-state";

export async function markReadAction(_prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await markNotificationsRead(ctx);
    revalidatePath("/", "layout");
    return { status: "success" };
  } catch (e) {
    return toActionError(e);
  }
}

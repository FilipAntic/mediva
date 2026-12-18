"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { toActionError } from "@/server/action";
import { getActionContext } from "@/server/auth/session";
import { markAllNewsSeen } from "@/server/services/news";

export async function markAllNewsSeenAction(): Promise<ActionState> {
  try {
    await markAllNewsSeen(await getActionContext());
    revalidatePath("/", "layout");
    return { status: "success" };
  } catch (e) {
    return toActionError(e);
  }
}

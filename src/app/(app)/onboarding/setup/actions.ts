"use server";

import { redirect } from "next/navigation";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { saveOnboardingSetup } from "@/server/services/signup";
import type { ActionState } from "@/lib/action-state";

export async function saveSetupAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await saveOnboardingSetup(ctx, formToObject(fd));
  } catch (e) {
    return toActionError(e);
  }
  redirect("/?welcome=1");
}

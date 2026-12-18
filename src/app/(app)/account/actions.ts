"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/action-state";
import { formToObject, toActionError } from "@/server/action";
import { getActionContext } from "@/server/auth/session";
import { updateGuidePreferences } from "@/server/services/guide";

export async function updateGuidePreferencesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updateGuidePreferences(ctx, formToObject(formData));
    revalidatePath("/", "layout");
    return { status: "success", message: "Podešavanja su sačuvana." };
  } catch (e) {
    return toActionError(e);
  }
}

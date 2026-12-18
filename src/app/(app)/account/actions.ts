"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { formToObject, toActionError } from "@/server/action";
import { getActionContext } from "@/server/auth/session";
import { updateGuidePreferences } from "@/server/services/guide";
import { restartTours } from "@/server/services/tours";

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

/** Turns the tours on and goes to the dashboard, where the first one starts. */
export async function restartToursAction(_prev: ActionState): Promise<ActionState> {
  try {
    await restartTours(await getActionContext());
    revalidatePath("/", "layout");
    redirect("/");
  } catch (e) {
    return toActionError(e);
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { recordExpense, voidExpense } from "@/server/services/business/expenses";
import type { ActionState } from "@/lib/action-state";

export async function recordExpenseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await recordExpense(ctx, formToObject(fd));
    revalidatePath("/business", "layout");
    return { status: "success", message: "Trošak je evidentiran." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function voidExpenseAction(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await voidExpense(ctx, id, formToObject(fd));
    revalidatePath("/business", "layout");
    return { status: "success", message: "Trošak je storniran." };
  } catch (e) {
    return toActionError(e);
  }
}

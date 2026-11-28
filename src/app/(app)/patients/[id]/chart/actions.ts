"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { addOdontogramEntry, changeOdontogramEntryStatus } from "@/server/services/clinical/chart";
import type { ActionState } from "@/lib/action-state";

export async function addEntryAction(patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await addOdontogramEntry(ctx, patientId, formToObject(fd));
    revalidatePath(`/patients/${patientId}/chart`);
    return { status: "success", message: "Nalaz je upisan." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function entryStatusAction(patientId: string, entryId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await changeOdontogramEntryStatus(ctx, entryId, formToObject(fd));
    revalidatePath(`/patients/${patientId}/chart`);
    return { status: "success", message: "Sačuvano." };
  } catch (e) {
    return toActionError(e);
  }
}

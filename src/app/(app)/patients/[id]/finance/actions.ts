"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { recordPayment, setPaymentFiscalReceipt, voidPayment } from "@/server/services/finance";
import type { ActionState } from "@/lib/action-state";

export async function recordPaymentAction(patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await recordPayment(ctx, patientId, formToObject(fd));
    revalidatePath(`/patients/${patientId}/finance`);
    return { status: "success", message: "Uplata je evidentirana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function voidPaymentAction(patientId: string, paymentId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await voidPayment(ctx, paymentId, formToObject(fd));
    revalidatePath(`/patients/${patientId}/finance`);
    return { status: "success", message: "Uplata je stornirana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setFiscalReceiptAction(patientId: string, paymentId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await setPaymentFiscalReceipt(ctx, paymentId, formToObject(fd));
    revalidatePath(`/patients/${patientId}/finance`);
    revalidatePath("/business");
    return { status: "success", message: "Broj fiskalnog računa je sačuvan." };
  } catch (e) {
    return toActionError(e);
  }
}

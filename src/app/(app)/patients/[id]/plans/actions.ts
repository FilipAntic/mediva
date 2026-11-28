"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { addPlanItem, createPlan, setPlanItemStatus, setPlanStatus, updatePlan, updatePlanItem } from "@/server/services/clinical/plans";
import type { ActionState } from "@/lib/action-state";

const planPath = (patientId: string, planId: string) => `/patients/${patientId}/plans/${planId}`;

export async function createPlanAction(patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  let planId: string;
  try {
    const ctx = await getActionContext();
    planId = (await createPlan(ctx, patientId, formToObject(fd))).id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(planPath(patientId, planId));
}

export async function updatePlanAction(patientId: string, planId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updatePlan(ctx, planId, formToObject(fd));
    revalidatePath(planPath(patientId, planId));
    return { status: "success", message: "Plan je sačuvan." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function planStatusAction(patientId: string, planId: string, status: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await setPlanStatus(ctx, planId, { status });
    revalidatePath(planPath(patientId, planId));
    return { status: "success" };
  } catch (e) {
    return toActionError(e);
  }
}

export async function addItemAction(patientId: string, planId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await addPlanItem(ctx, planId, formToObject(fd));
    revalidatePath(planPath(patientId, planId));
    return { status: "success", message: "Stavka je dodata." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function updateItemAction(patientId: string, planId: string, itemId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updatePlanItem(ctx, itemId, formToObject(fd));
    revalidatePath(planPath(patientId, planId));
    return { status: "success", message: "Stavka je sačuvana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function itemStatusAction(patientId: string, planId: string, itemId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await setPlanItemStatus(ctx, itemId, formToObject(fd));
    revalidatePath(planPath(patientId, planId));
    return { status: "success" };
  } catch (e) {
    return toActionError(e);
  }
}

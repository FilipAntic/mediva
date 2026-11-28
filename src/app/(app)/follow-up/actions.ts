"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { addContact, assignTask, closeTask, createManualTask, reopenTask } from "@/server/services/followup/tasks";
import { generateFollowUps } from "@/server/services/followup/engine";
import type { ActionState } from "@/lib/action-state";

const done = (msg: string, id?: string): ActionState => {
  revalidatePath("/follow-up");
  if (id) revalidatePath(`/follow-up/${id}`);
  return { status: "success", message: msg };
};

export async function createTaskAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const ctx = await getActionContext();
    id = (await createManualTask(ctx, formToObject(fd))).id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/follow-up/${id}`);
}

export async function assignAction(taskId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const m = String(fd.get("membershipId") ?? "");
    await assignTask(ctx, taskId, m || null);
    return done("Zadatak je dodeljen.", taskId);
  } catch (e) {
    return toActionError(e);
  }
}

export async function contactAction(taskId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await addContact(ctx, taskId, formToObject(fd));
    return done("Kontakt je evidentiran.", taskId);
  } catch (e) {
    return toActionError(e);
  }
}

export async function closeAction(taskId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await closeTask(ctx, taskId, formToObject(fd));
    return done("Zadatak je zatvoren.", taskId);
  } catch (e) {
    return toActionError(e);
  }
}

export async function reopenAction(taskId: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await reopenTask(ctx, taskId);
    return done("Zadatak je ponovo otvoren.", taskId);
  } catch (e) {
    return toActionError(e);
  }
}

export async function refreshAction(_prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    if (!ctx.permissions.has("followup.read")) return { status: "error", message: "Nemate dozvolu." };
    const r = await generateFollowUps(ctx.tenantId);
    return done(`Provera završena: ${r.created} novih, ${r.resolved} automatski zatvorenih.`);
  } catch (e) {
    return toActionError(e);
  }
}

"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import {
  amendNote, closeVisit, recordTreatment, saveNoteDraft, signNote, startVisit, voidTreatment,
} from "@/server/services/clinical/visits";
import type { ActionState } from "@/lib/action-state";

export async function startVisitAction(patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  let visitId: string;
  try {
    const ctx = await getActionContext();
    const raw = formToObject(fd);
    visitId = (await startVisit(ctx, patientId, { providerId: raw.providerId || null, appointmentId: raw.appointmentId || null })).id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/patients/${patientId}/visits/${visitId}`);
}

const visitPath = (patientId: string, visitId: string) => `/patients/${patientId}/visits/${visitId}`;

export async function saveNoteAction(patientId: string, visitId: string, noteId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const raw = formToObject(fd);
    const note = await saveNoteDraft(ctx, visitId, noteId, raw);
    if (raw.intent === "sign") await signNote(ctx, note.id);
    revalidatePath(visitPath(patientId, visitId));
    return { status: "success", message: raw.intent === "sign" ? "Beleška je potpisana." : "Nacrt je sačuvan.", data: { noteId: note.id } };
  } catch (e) {
    return toActionError(e);
  }
}

export async function amendNoteAction(patientId: string, visitId: string, noteId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await amendNote(ctx, noteId, formToObject(fd));
    revalidatePath(visitPath(patientId, visitId));
    return { status: "success", message: "Dopuna je sačuvana i potpisana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function recordTreatmentAction(patientId: string, visitId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await recordTreatment(ctx, visitId, formToObject(fd));
    revalidatePath(visitPath(patientId, visitId));
    return { status: "success", message: "Usluga je evidentirana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function voidTreatmentAction(patientId: string, visitId: string, treatmentId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await voidTreatment(ctx, treatmentId, formToObject(fd));
    revalidatePath(visitPath(patientId, visitId));
    return { status: "success", message: "Usluga je stornirana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function closeVisitAction(patientId: string, visitId: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await closeVisit(ctx, visitId);
    revalidatePath(visitPath(patientId, visitId));
    return { status: "success", message: "Poseta je zatvorena." };
  } catch (e) {
    return toActionError(e);
  }
}

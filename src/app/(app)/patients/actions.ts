"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import {
  createPatient,
  recordConsent,
  quickAddPatient,
  searchPatients,
  setPatientArchived,
  updateMedicalProfile,
  updatePatient,
} from "@/server/services/patients";
import type { ActionState } from "@/lib/action-state";

export async function createPatientAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const ctx = await getActionContext();
    id = (await createPatient(ctx, formToObject(fd))).id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/patients/${id}?created=1`);
}

export async function updatePatientAction(patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updatePatient(ctx, patientId, formToObject(fd));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/patients/${patientId}`);
  redirect(`/patients/${patientId}?updated=1`);
}

export async function updateMedicalAction(patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updateMedicalProfile(ctx, patientId, formToObject(fd));
    revalidatePath(`/patients/${patientId}`);
    return { status: "success", message: "Anamneza je sačuvana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function recordConsentAction(patientId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await recordConsent(ctx, patientId, formToObject(fd));
    revalidatePath(`/patients/${patientId}`);
    return { status: "success", message: "Saglasnost je evidentirana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setArchivedAction(patientId: string, archived: boolean, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await setPatientArchived(ctx, patientId, archived);
    revalidatePath(`/patients/${patientId}`);
    return { status: "success", message: archived ? "Pacijent je arhiviran." : "Pacijent je vraćen u aktivne." };
  } catch (e) {
    return toActionError(e);
  }
}

/** Patient picker search (appointment form). Returns minimal, non-medical fields. */
export async function searchPatientsAction(q: string) {
  try {
    const ctx = await getActionContext();
    const rows = await searchPatients(ctx, String(q ?? ""));
    return rows.map(toPatientOption);
  } catch {
    return [];
  }
}

type PickerRow = { id: string; patientNumber: number; firstName: string; lastName: string; dateOfBirth?: Date | null; phone: string | null };
const toPatientOption = (p: PickerRow) => ({
  id: p.id,
  label: `${p.firstName} ${p.lastName}`,
  sub: [`br. ${p.patientNumber}`, p.dateOfBirth ? p.dateOfBirth.toISOString().slice(0, 4) : null, p.phone].filter(Boolean).join(" · "),
});

export type QuickAddState =
  | { status: "created"; patient: ReturnType<typeof toPatientOption> }
  | { status: "duplicates"; candidates: ReturnType<typeof toPatientOption>[] }
  | ActionState;

/** Quick add from the appointment form (name + phone); the full record is filled in later. */
export async function quickAddPatientAction(input: { firstName: string; lastName: string; phone: string; ignoreDuplicates: boolean }): Promise<QuickAddState> {
  try {
    const ctx = await getActionContext();
    const result = await quickAddPatient(ctx, input);
    if (result.outcome === "possible_duplicates") return { status: "duplicates", candidates: result.candidates.map(toPatientOption) };
    revalidatePath("/patients");
    return { status: "created", patient: toPatientOption(result.patient) };
  } catch (e) {
    return toActionError(e);
  }
}

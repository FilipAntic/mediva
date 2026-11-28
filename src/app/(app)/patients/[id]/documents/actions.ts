"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { toActionError } from "@/server/action";
import { archiveDocument, finalizeDocumentUpload, initDocumentUpload } from "@/server/services/documents";
import { supabaseStorage } from "@/server/storage/supabase-storage";
import type { ActionState } from "@/lib/action-state";

type Result<T> = ({ ok: true } & T) | { ok: false; message: string; fieldErrors?: Record<string, string> };

function fail(e: unknown): { ok: false; message: string; fieldErrors?: Record<string, string> } {
  const s = toActionError(e);
  return s.status === "error" ? { ok: false, message: s.message, fieldErrors: s.fieldErrors } : { ok: false, message: "Greška." };
}

export async function initUploadAction(patientId: string, meta: Record<string, unknown>): Promise<Result<{ documentId: string; storageKey: string; token: string }>> {
  try {
    const ctx = await getActionContext();
    const r = await initDocumentUpload(ctx, patientId, meta, supabaseStorage);
    return { ok: true, documentId: r.documentId, storageKey: r.storageKey, token: r.token };
  } catch (e) {
    return fail(e);
  }
}

export async function finalizeUploadAction(patientId: string, documentId: string): Promise<Result<object>> {
  try {
    const ctx = await getActionContext();
    await finalizeDocumentUpload(ctx, documentId, supabaseStorage);
    revalidatePath(`/patients/${patientId}/documents`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function archiveDocumentAction(patientId: string, documentId: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await archiveDocument(ctx, documentId);
    revalidatePath(`/patients/${patientId}/documents`);
    return { status: "success" };
  } catch (e) {
    return toActionError(e);
  }
}

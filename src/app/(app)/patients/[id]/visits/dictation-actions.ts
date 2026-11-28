"use server";

import { getActionContext } from "@/server/auth/session";
import { toActionError } from "@/server/action";
import { dictateNote, DICTATION_MAX_BYTES, type DictationResult } from "@/server/services/clinical/dictation";
import { getExtractionProvider, getSttProvider } from "@/server/ai/registry";
import { AIProviderError } from "@/server/ai/types";

export type DictationActionResult = ({ ok: true } & DictationResult) | { ok: false; message: string };

/** Receives the recorded audio (multipart), returns transcript + validated draft. Audio is not persisted. */
export async function dictateAction(visitId: string, fd: FormData): Promise<DictationActionResult> {
  try {
    const ctx = await getActionContext();
    const file = fd.get("audio");
    if (!(file instanceof File)) return { ok: false, message: "Snimak nije primljen." };
    if (file.size > DICTATION_MAX_BYTES) return { ok: false, message: "Snimak je predugačak (najviše oko 4 minuta)." };
    let stt, extractor;
    try {
      stt = getSttProvider();
      extractor = getExtractionProvider();
    } catch (e) {
      if (e instanceof AIProviderError) return { ok: false, message: "AI diktiranje nije podešeno na serveru." };
      throw e;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await dictateNote(ctx, visitId, { bytes, mimeType: file.type || "audio/webm" }, { stt, extractor });
    return { ok: true, ...result };
  } catch (e) {
    const s = toActionError(e);
    return { ok: false, message: s.status === "error" ? s.message : "Greška." };
  }
}

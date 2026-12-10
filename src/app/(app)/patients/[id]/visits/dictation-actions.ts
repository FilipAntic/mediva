"use server";

import { getActionContext } from "@/server/auth/session";
import { toActionError } from "@/server/action";
import {
  DICTATION_MAX_BYTES,
  extractDictation,
  transcribeDictation,
  type DictationDraft,
  type DictationTranscript,
} from "@/server/services/clinical/dictation";
import { getExtractionProvider, getSttProvider } from "@/server/ai/registry";
import { AIProviderError } from "@/server/ai/types";
import { uuid } from "@/lib/validation";

type ActionFailure = { ok: false; message: string };
export type TranscribeActionResult = ({ ok: true } & DictationTranscript) | ActionFailure;
export type ExtractActionResult = ({ ok: true } & DictationDraft) | ActionFailure;

const NOT_CONFIGURED: ActionFailure = { ok: false, message: "AI diktiranje nije podešeno na serveru." };

function toFailure(e: unknown): ActionFailure {
  if (e instanceof AIProviderError) return NOT_CONFIGURED;
  const s = toActionError(e);
  return { ok: false, message: s.status === "error" ? s.message : "Greška." };
}

/** Step 1: receives the recorded audio (multipart), returns the transcript. Audio is not persisted. */
export async function transcribeAction(visitId: string, fd: FormData): Promise<TranscribeActionResult> {
  try {
    const ctx = await getActionContext();
    const file = fd.get("audio");
    if (!(file instanceof File)) return { ok: false, message: "Snimak nije primljen." };
    if (file.size > DICTATION_MAX_BYTES) return { ok: false, message: "Snimak je predugačak (najviše oko 4 minuta)." };
    const stt = getSttProvider();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await transcribeDictation(ctx, visitId, { bytes, mimeType: file.type || "audio/webm" }, { stt });
    return { ok: true, ...result };
  } catch (e) {
    return toFailure(e);
  }
}

/** Step 2: turns a saved transcript into a validated note draft. */
export async function extractAction(transcriptionId: string): Promise<ExtractActionResult> {
  if (!uuid.safeParse(transcriptionId).success) return { ok: false, message: "Transkript nije pronađen." };
  try {
    const ctx = await getActionContext();
    const extractor = getExtractionProvider();
    const result = await extractDictation(ctx, transcriptionId, { extractor });
    return { ok: true, ...result };
  } catch (e) {
    return toFailure(e);
  }
}

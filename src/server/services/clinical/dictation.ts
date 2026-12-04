import { tenantDb } from "../../db/tenant-db";
import { assertPermission, hasModule, planFeatureLocked, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { AppError, conflict, notFound } from "../../errors";
import { normalizeTranscript } from "@/lib/ai/normalize";
import { utcToZoned } from "@/lib/dates";
import { AIProviderError, type ClinicalExtractionProvider, type SpeechToTextProvider } from "../../ai/types";
import { validateExtraction, type ValidatedExtraction } from "../../ai/validate-extraction";
import { assertWithinLimit } from "../usage";
import { prisma } from "../../db/client";

export const DICTATION_MAX_BYTES = 4 * 1024 * 1024; // ~4 min of Opus at 32 kbps, under Vercel's request limit
/**
 * Detect the audio container from magic bytes (the browser-reported MIME type varies by device and is not trusted).
 * Returns the MIME type to send to the speech-to-text provider, or null if it is not a supported audio file.
 */
export function detectAudioMime(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm"; // EBML (WebM/Matroska)
  if (b.length >= 4 && ascii(0, 4) === "OggS") return "audio/ogg";
  if (b.length >= 12 && ascii(4, 8) === "ftyp") return "audio/mp4"; // MP4/M4A (Safari recordings, phone memos)
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "audio/wav";
  if (b.length >= 3 && (ascii(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0))) return "audio/mpeg"; // MP3 / AAC ADTS
  if (b.length >= 4 && ascii(0, 4) === "fLaC") return "audio/flac";
  return null;
}

export interface DictationResult {
  transcriptionId: string;
  extractionId: string | null;
  transcript: string;
  normalizedTranscript: string;
  draft: ValidatedExtraction | null;
  error: string | null;
}

const PROVIDER_MESSAGES: Record<string, string> = {
  not_configured: "AI diktiranje nije podešeno na serveru.",
  auth: "AI servis odbija pristup (proverite API ključ).",
  rate_limited: "AI servis je trenutno preopterećen. Pokušajte ponovo za minut.",
  network: "AI servis nije dostupan. Proverite internet vezu.",
  refusal: "AI servis je odbio obradu ovog diktata.",
};

/**
 * Dictation → transcript → structured DRAFT. Never writes to the clinical note itself:
 * the dentist reviews the draft in the editor, saves it, and signs.
 * Audio is processed in memory only and never stored by Mediva.
 */
export async function dictateNote(
  ctx: TenantContext,
  visitId: string,
  audio: { bytes: Uint8Array; mimeType: string },
  deps: { stt: SpeechToTextProvider; extractor: ClinicalExtractionProvider },
): Promise<DictationResult> {
  assertPermission(ctx, "clinical.write");
  if (ctx.lockedModules.has("ai_dictation")) throw planFeatureLocked("ai_dictation", ctx.plan);
  if (!hasModule(ctx, "ai_dictation")) throw new AppError("FORBIDDEN", "AI diktiranje nije uključeno u paket ove ordinacije.");
  // Monthly allowance: blocks a new dictation once the month's minutes are used (one recording may run over).
  await assertWithinLimit(prisma, ctx, "aiMinutesPerMonth", 0.01);
  const db = tenantDb(ctx.tenantId);
  const settings = await db.tenantSettings.findUnique({ where: { tenantId: ctx.tenantId }, select: { aiDictationEnabled: true } });
  if (!settings?.aiDictationEnabled) throw new AppError("FORBIDDEN", "AI diktiranje nije uključeno za ovu ordinaciju.");

  const visit = await db.visit.findUnique({ where: { id: visitId } });
  if (!visit) throw notFound("Poseta nije pronađena.");
  if (visit.status !== "open") throw conflict("Poseta je zatvorena.");

  if (audio.bytes.byteLength < 1000) throw new AppError("VALIDATION", "Snimak je prekratak.");
  const mime = detectAudioMime(audio.bytes.subarray(0, 16));
  if (!mime) throw new AppError("VALIDATION", "Nepodržan format snimka (podržano: WebM, OGG, M4A/MP4, WAV, MP3, FLAC).");
  if (audio.bytes.byteLength > DICTATION_MAX_BYTES) throw new AppError("VALIDATION", "Snimak je predugačak (najviše oko 4 minuta).");

  // 1) Transcription
  let tr;
  try {
    tr = await deps.stt.transcribe(audio.bytes, mime);
  } catch (e) {
    const code = e instanceof AIProviderError ? e.code : "unknown";
    await audit(ctx, { action: "ai.transcription_failed", entityType: "Visit", entityId: visitId, metadata: { provider: deps.stt.name, code } });
    throw new AppError("CONFLICT", PROVIDER_MESSAGES[code] ?? "Transkripcija nije uspela. Pokušajte ponovo.");
  }
  if (!tr.text) throw new AppError("VALIDATION", "Govor nije prepoznat. Pokušajte ponovo, bliže mikrofonu.");

  const normalized = normalizeTranscript(tr.text);
  const transcription = await db.$transaction(async (tx) => {
    const t = await tx.aITranscription.create({
      data: {
        tenantId: ctx.tenantId, patientId: visit.patientId, visitId, provider: deps.stt.name, model: tr.model, status: "completed",
        transcript: tr.text, normalizedTranscript: normalized, languageCode: tr.languageCode, durationSec: tr.durationSec, createdById: ctx.userId,
      },
    });
    // Audit: metadata only — never the transcript text.
    await audit(ctx, { action: "ai.transcribed", entityType: "Visit", entityId: visitId, metadata: { transcriptionId: t.id, provider: deps.stt.name, model: tr.model, durationSec: tr.durationSec } }, tx);
    return t;
  });

  // 2) Extraction (a failure keeps the transcript usable)
  const visitDate = utcToZoned(visit.startedAt, ctx.timezone).date;
  try {
    const ex = await deps.extractor.extract(normalized);
    const validated = validateExtraction(ex.output, normalized, visitDate);
    const extraction = await db.$transaction(async (tx) => {
      const x = await tx.aIExtraction.create({
        data: {
          tenantId: ctx.tenantId, transcriptionId: transcription.id, provider: deps.extractor.name, model: ex.model, status: "completed",
          output: JSON.parse(JSON.stringify(validated)), warnings: validated.warnings, inputTokens: ex.inputTokens, outputTokens: ex.outputTokens,
          createdById: ctx.userId,
        },
      });
      await audit(ctx, {
        action: "ai.extracted",
        entityType: "Visit",
        entityId: visitId,
        metadata: { extractionId: x.id, provider: deps.extractor.name, model: ex.model, fields: Object.keys(validated.fields), warnings: validated.warnings.length },
      }, tx);
      return x;
    });
    return { transcriptionId: transcription.id, extractionId: extraction.id, transcript: tr.text, normalizedTranscript: normalized, draft: validated, error: null };
  } catch (e) {
    const code = e instanceof AIProviderError ? e.code : "unknown";
    await db.$transaction(async (tx) => {
      await tx.aIExtraction.create({
        data: { tenantId: ctx.tenantId, transcriptionId: transcription.id, provider: deps.extractor.name, model: "-", status: "failed", errorCode: code, createdById: ctx.userId },
      });
      await audit(ctx, { action: "ai.extraction_failed", entityType: "Visit", entityId: visitId, metadata: { transcriptionId: transcription.id, code } }, tx);
    });
    return {
      transcriptionId: transcription.id, extractionId: null, transcript: tr.text, normalizedTranscript: normalized, draft: null,
      error: `${PROVIDER_MESSAGES[code] ?? "AI obrada nije uspela."} Transkript je sačuvan — možete ga koristiti ručno.`,
    };
  }
}

/** Clinic owner/admin switch. Enabling requires confirming that data-processing agreements are in place. */
export async function setAiDictation(ctx: TenantContext, enabled: boolean, confirmedAgreements: boolean, now = new Date()) {
  assertPermission(ctx, "clinic.settings.manage");
  if (enabled && !hasModule(ctx, "ai_dictation")) throw new AppError("FORBIDDEN", "AI diktiranje nije uključeno u paket ove ordinacije.");
  if (enabled && !confirmedAgreements) {
    throw new AppError("VALIDATION", "Potvrdite da su ugovori o obradi podataka zaključeni.", { confirm: "Obavezna potvrda." });
  }
  const db = tenantDb(ctx.tenantId);
  await db.$transaction(async (tx) => {
    await tx.tenantSettings.update({
      where: { tenantId: ctx.tenantId },
      data: enabled
        ? { aiDictationEnabled: true, aiDictationEnabledAt: now, aiDictationEnabledById: ctx.userId }
        : { aiDictationEnabled: false },
    });
    await audit(ctx, { action: "tenant.ai_dictation_changed", entityType: "Tenant", entityId: ctx.tenantId, metadata: { enabled } }, tx);
  });
}

/** Ensure an extraction belongs to this tenant and to the given visit (used when saving an AI-assisted draft). */
export async function assertExtractionForVisit(ctx: TenantContext, extractionId: string, visitId: string) {
  const x = await tenantDb(ctx.tenantId).aIExtraction.findUnique({ where: { id: extractionId }, include: { transcription: { select: { visitId: true } } } });
  if (!x || x.status !== "completed" || x.transcription.visitId !== visitId) throw new AppError("VALIDATION", "Neispravan AI nacrt.");
}

import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { closeVisit, getVisit, saveNoteDraft, signNote, startVisit } from "@/server/services/clinical/visits";
import { extractDictation, setAiDictation, transcribeDictation } from "@/server/services/clinical/dictation";
import { fakeExtractor, fakeStt } from "@/server/ai/fake-providers";
import { AIProviderError, type ClinicalExtractionProvider, type SpeechToTextProvider } from "@/server/ai/types";
import type { TenantContext } from "@/server/auth/context";
import { createTestClinic, expectAppError, patientInput, type TestClinic } from "../helpers";

let C: TestClinic;
let patientId: string;
// Synthetic WebM header (EBML magic) + padding; the fake STT ignores the content.
const webm = new Uint8Array(5000);
webm.set([0x1a, 0x45, 0xdf, 0xa3]);
const audio = { bytes: webm, mimeType: "audio/webm;codecs=opus" };
const deps = { stt: fakeStt(), extractor: fakeExtractor() };

/** Both dictation steps, the way the note composer calls them. */
async function dictate(
  ctx: TenantContext,
  visitId: string,
  input: { bytes: Uint8Array; mimeType: string },
  providers: { stt: SpeechToTextProvider; extractor: ClinicalExtractionProvider },
) {
  const transcribed = await transcribeDictation(ctx, visitId, input, { stt: providers.stt });
  const extracted = await extractDictation(ctx, transcribed.transcriptionId, { extractor: providers.extractor });
  return { ...transcribed, ...extracted };
}

beforeAll(async () => {
  C = await createTestClinic();
  patientId = (await createPatient(C.owner, patientInput())).id;
});

describe("AI dictation", () => {
  it("is off by default and can only be enabled with confirmation by a manager", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    await expectAppError(dictate(C.dentist, visit.id, audio, deps), "FORBIDDEN");
    await expectAppError(setAiDictation(C.owner, true, false), "VALIDATION");
    await expectAppError(setAiDictation(C.dentist, true, true), "FORBIDDEN");
    await setAiDictation(C.owner, true, true);
    const s = await tenantDb(C.tenantId).tenantSettings.findUniqueOrThrow({ where: { tenantId: C.tenantId } });
    expect(s).toMatchObject({ aiDictationEnabled: true, aiDictationEnabledById: C.owner.userId });
  });

  it("transcribes, normalizes and returns a validated draft without touching the note", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const r = await dictate(C.dentist, visit.id, audio, deps);
    expect(r.normalizedTranscript).toContain("zub 36");
    expect(r.normalizedTranscript).toContain("za 7 dana");
    expect(r.draft?.fields.findings?.value).toContain("36");
    expect(r.draft?.fields.followUpDate?.value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((await getVisit(C.dentist, visit.id)).notes).toHaveLength(0); // nothing saved automatically

    const tr = await prisma.aITranscription.findUniqueOrThrow({ where: { id: r.transcriptionId } });
    expect(tr.transcript).toContain("trideset šest"); // raw transcript preserved unchanged
    const logs = await prisma.auditLog.findMany({ where: { entityId: visit.id, action: { startsWith: "ai." } } });
    expect(logs.map((l) => l.action).sort()).toEqual(["ai.extracted", "ai.transcribed"]);
    expect(JSON.stringify(logs)).not.toContain("kanala"); // no transcript text in the audit log
  });

  it("saving the AI draft marks the version as AI-assisted (sticky) and signing keeps the provenance", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const r = await dictate(C.dentist, visit.id, audio, deps);
    const note = await saveNoteDraft(C.dentist, visit.id, null, { treatmentText: "Ispravljeno ručno", aiExtractionId: r.extractionId });
    await saveNoteDraft(C.dentist, visit.id, note.id, { treatmentText: "Još jedna ručna izmena" });
    await signNote(C.dentist, note.id);
    const v = await prisma.clinicalNoteVersion.findFirstOrThrow({ where: { noteId: note.id } });
    expect(v).toMatchObject({ kind: "original", aiAssisted: true, aiExtractionId: r.extractionId, treatmentText: "Još jedna ručna izmena" });
  });

  it("rejects an extraction from another visit or clinic", async () => {
    const v1 = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const v2 = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const r = await dictate(C.dentist, v1.id, audio, deps);
    await expectAppError(saveNoteDraft(C.dentist, v2.id, null, { findings: "x", aiExtractionId: r.extractionId }), "VALIDATION");
    const other = await createTestClinic();
    await expectAppError(dictate(other.dentist, v1.id, audio, deps), "FORBIDDEN"); // not enabled there
    await setAiDictation(other.owner, true, true);
    await expectAppError(dictate(other.dentist, v1.id, audio, deps), "NOT_FOUND");
  });

  it("keeps the transcript when extraction fails, and reports transcription failures cleanly", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const failing = { name: "test", extract: async () => { throw new AIProviderError("rate_limited", "x"); } };
    const r = await dictate(C.dentist, visit.id, audio, { stt: fakeStt(), extractor: failing });
    expect(r.draft).toBeNull();
    expect(r.error).toContain("Transkript je sačuvan");
    expect(r.transcript).toBeTruthy();
    const brokenStt: SpeechToTextProvider = { name: "test", transcribe: async () => { throw new AIProviderError("network", "x"); } };
    await expectAppError(dictate(C.dentist, visit.id, audio, { stt: brokenStt, extractor: fakeExtractor() }), "CONFLICT");
    await expectAppError(dictate(C.dentist, visit.id, audio, { stt: fakeStt(""), extractor: fakeExtractor() }), "VALIDATION");
  });

  it("returns the transcript before any extraction exists, then extracts from the saved transcript", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const t = await transcribeDictation(C.dentist, visit.id, audio, { stt: fakeStt() });
    expect(t.normalizedTranscript).toContain("zub 36");
    expect(await prisma.aIExtraction.count({ where: { transcriptionId: t.transcriptionId } })).toBe(0);

    const x = await extractDictation(C.dentist, t.transcriptionId, { extractor: fakeExtractor() });
    expect(x.draft?.fields.findings?.value).toContain("36");
    expect(await prisma.aIExtraction.count({ where: { transcriptionId: t.transcriptionId } })).toBe(1);
  });

  it("records how long transcription and extraction took, in milliseconds, in the audit log", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const ticks = [1_000, 4_500, 10_000, 18_250];
    const nowMs = () => ticks.shift() ?? 0;
    const t = await transcribeDictation(C.dentist, visit.id, audio, { stt: fakeStt(), nowMs });
    await extractDictation(C.dentist, t.transcriptionId, { extractor: fakeExtractor(), nowMs });

    const logs = await prisma.auditLog.findMany({ where: { entityId: visit.id, action: { in: ["ai.transcribed", "ai.extracted"] } } });
    const durationMs = Object.fromEntries(logs.map((l) => [l.action, (l.metadata as { durationMs?: number }).durationMs]));
    expect(durationMs).toEqual({ "ai.transcribed": 3_500, "ai.extracted": 8_250 });
  });

  it("extraction checks permission, clinic and that the visit is still open", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const t = await transcribeDictation(C.dentist, visit.id, audio, { stt: fakeStt() });
    const extractor = fakeExtractor();
    await expectAppError(extractDictation(C.receptionist, t.transcriptionId, { extractor }), "FORBIDDEN");
    const other = await createTestClinic();
    await setAiDictation(other.owner, true, true);
    await expectAppError(extractDictation(other.dentist, t.transcriptionId, { extractor }), "NOT_FOUND");
    await closeVisit(C.dentist, visit.id);
    await expectAppError(extractDictation(C.dentist, t.transcriptionId, { extractor }), "CONFLICT");
  });

  it("validates audio and permissions; closed visits cannot be dictated", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    // Content decides, not the claimed type: random bytes labelled as audio are rejected.
    await expectAppError(dictate(C.dentist, visit.id, { bytes: new Uint8Array(5000), mimeType: "audio/webm" }, deps), "VALIDATION");
    // A real container with an odd browser label is accepted.
    const m4a = new Uint8Array(5000);
    m4a.set([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]);
    expect((await dictate(C.dentist, visit.id, { bytes: m4a, mimeType: "audio/x-whatever" }, deps)).transcript).toBeTruthy();
    await expectAppError(dictate(C.dentist, visit.id, { bytes: new Uint8Array(10), mimeType: "audio/webm" }, deps), "VALIDATION");
    await expectAppError(dictate(C.receptionist, visit.id, audio, deps), "FORBIDDEN");
    await closeVisit(C.dentist, visit.id);
    await expectAppError(dictate(C.dentist, visit.id, audio, deps), "CONFLICT");
  });
});

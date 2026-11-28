import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { closeVisit, getVisit, saveNoteDraft, signNote, startVisit } from "@/server/services/clinical/visits";
import { dictateNote, setAiDictation } from "@/server/services/clinical/dictation";
import { fakeExtractor, fakeStt } from "@/server/ai/fake-providers";
import { AIProviderError, type SpeechToTextProvider } from "@/server/ai/types";
import { createTestClinic, expectAppError, patientInput, type TestClinic } from "../helpers";

let C: TestClinic;
let patientId: string;
// Synthetic WebM header (EBML magic) + padding; the fake STT ignores the content.
const webm = new Uint8Array(5000);
webm.set([0x1a, 0x45, 0xdf, 0xa3]);
const audio = { bytes: webm, mimeType: "audio/webm;codecs=opus" };
const deps = { stt: fakeStt(), extractor: fakeExtractor() };

beforeAll(async () => {
  C = await createTestClinic();
  patientId = (await createPatient(C.owner, patientInput())).id;
});

describe("AI dictation", () => {
  it("is off by default and can only be enabled with confirmation by a manager", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    await expectAppError(dictateNote(C.dentist, visit.id, audio, deps), "FORBIDDEN");
    await expectAppError(setAiDictation(C.owner, true, false), "VALIDATION");
    await expectAppError(setAiDictation(C.dentist, true, true), "FORBIDDEN");
    await setAiDictation(C.owner, true, true);
    const s = await tenantDb(C.tenantId).tenantSettings.findUniqueOrThrow({ where: { tenantId: C.tenantId } });
    expect(s).toMatchObject({ aiDictationEnabled: true, aiDictationEnabledById: C.owner.userId });
  });

  it("transcribes, normalizes and returns a validated draft without touching the note", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const r = await dictateNote(C.dentist, visit.id, audio, deps);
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
    const r = await dictateNote(C.dentist, visit.id, audio, deps);
    const note = await saveNoteDraft(C.dentist, visit.id, null, { treatmentText: "Ispravljeno ručno", aiExtractionId: r.extractionId });
    await saveNoteDraft(C.dentist, visit.id, note.id, { treatmentText: "Još jedna ručna izmena" });
    await signNote(C.dentist, note.id);
    const v = await prisma.clinicalNoteVersion.findFirstOrThrow({ where: { noteId: note.id } });
    expect(v).toMatchObject({ kind: "original", aiAssisted: true, aiExtractionId: r.extractionId, treatmentText: "Još jedna ručna izmena" });
  });

  it("rejects an extraction from another visit or clinic", async () => {
    const v1 = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const v2 = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const r = await dictateNote(C.dentist, v1.id, audio, deps);
    await expectAppError(saveNoteDraft(C.dentist, v2.id, null, { findings: "x", aiExtractionId: r.extractionId }), "VALIDATION");
    const other = await createTestClinic();
    await expectAppError(dictateNote(other.dentist, v1.id, audio, deps), "FORBIDDEN"); // not enabled there
    await setAiDictation(other.owner, true, true);
    await expectAppError(dictateNote(other.dentist, v1.id, audio, deps), "NOT_FOUND");
  });

  it("keeps the transcript when extraction fails, and reports transcription failures cleanly", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    const failing = { name: "test", extract: async () => { throw new AIProviderError("rate_limited", "x"); } };
    const r = await dictateNote(C.dentist, visit.id, audio, { stt: fakeStt(), extractor: failing });
    expect(r.draft).toBeNull();
    expect(r.error).toContain("Transkript je sačuvan");
    expect(r.transcript).toBeTruthy();
    const brokenStt: SpeechToTextProvider = { name: "test", transcribe: async () => { throw new AIProviderError("network", "x"); } };
    await expectAppError(dictateNote(C.dentist, visit.id, audio, { stt: brokenStt, extractor: fakeExtractor() }), "CONFLICT");
    await expectAppError(dictateNote(C.dentist, visit.id, audio, { stt: fakeStt(""), extractor: fakeExtractor() }), "VALIDATION");
  });

  it("validates audio and permissions; closed visits cannot be dictated", async () => {
    const visit = await startVisit(C.dentist, patientId, { providerId: C.providerId });
    // Content decides, not the claimed type: random bytes labelled as audio are rejected.
    await expectAppError(dictateNote(C.dentist, visit.id, { bytes: new Uint8Array(5000), mimeType: "audio/webm" }, deps), "VALIDATION");
    // A real container with an odd browser label is accepted.
    const m4a = new Uint8Array(5000);
    m4a.set([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]);
    expect((await dictateNote(C.dentist, visit.id, { bytes: m4a, mimeType: "audio/x-whatever" }, deps)).transcript).toBeTruthy();
    await expectAppError(dictateNote(C.dentist, visit.id, { bytes: new Uint8Array(10), mimeType: "audio/webm" }, deps), "VALIDATION");
    await expectAppError(dictateNote(C.receptionist, visit.id, audio, deps), "FORBIDDEN");
    await closeVisit(C.dentist, visit.id);
    await expectAppError(dictateNote(C.dentist, visit.id, audio, deps), "CONFLICT");
  });
});

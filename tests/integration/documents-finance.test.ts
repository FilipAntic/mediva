import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { createPatient } from "@/server/services/patients";
import { archiveDocument, finalizeDocumentUpload, getDocumentUrl, initDocumentUpload, listDocuments } from "@/server/services/documents";
import { getPatientFinance, recordPayment, voidPayment } from "@/server/services/finance";
import { listProcedures, saveProcedure } from "@/server/services/catalog";
import { addPlanItem, createPlan } from "@/server/services/clinical/plans";
import { recordTreatment, startVisit, voidTreatment } from "@/server/services/clinical/visits";
import { detectMime } from "@/server/storage/types";
import { parseAmount, sumPara, fromPara } from "@/lib/money";
import { createTestClinic, expectAppError, memoryStorage, patientInput, PDF_BYTES, PNG_BYTES, type TestClinic } from "../helpers";

let C: TestClinic;
let patientId: string;
beforeAll(async () => {
  C = await createTestClinic();
  patientId = (await createPatient(C.owner, patientInput())).id;
});

const xray = (over: Record<string, unknown> = {}) => ({
  kind: "xray", title: "RVG 36", fileName: "rvg36.png", mimeType: "image/png", sizeBytes: String(PNG_BYTES.length), toothNumbers: ["36"], ...over,
});

describe("documents", () => {
  it("upload → verify → list → signed URL with audit", async () => {
    const storage = memoryStorage();
    const init = await initDocumentUpload(C.dentist, patientId, xray(), storage);
    expect(init.storageKey).toBe(`${C.tenantId}/${patientId}/${init.documentId}`);
    expect(await listDocuments(C.dentist, patientId)).toHaveLength(0); // pending is hidden
    storage.files.set(init.storageKey, PNG_BYTES); // browser uploads directly
    const doc = await finalizeDocumentUpload(C.dentist, init.documentId, storage);
    expect(doc).toMatchObject({ status: "ready", sizeBytes: PNG_BYTES.length, toothNumbers: [36] });
    expect((await listDocuments(C.assistant, patientId)).map((d) => d.id)).toEqual([init.documentId]);

    const url = await getDocumentUrl(C.assistant, init.documentId, storage);
    expect(url).toContain("ttl=60");
    const access = await prisma.auditLog.findMany({ where: { entityId: init.documentId, action: "document.accessed" } });
    expect(access).toHaveLength(1);
    expect(access[0].actorUserId).toBe(C.assistant.userId);
  });

  it("rejects files whose content does not match the declared type, and removes them", async () => {
    const storage = memoryStorage();
    const init = await initDocumentUpload(C.dentist, patientId, xray({ title: "Lažni PNG" }), storage);
    storage.files.set(init.storageKey, new TextEncoder().encode("<html><script>alert(1)</script>"));
    await expectAppError(finalizeDocumentUpload(C.dentist, init.documentId, storage), "VALIDATION");
    expect(storage.removed).toContain(init.storageKey);
    expect((await prisma.medicalDocument.findUniqueOrThrow({ where: { id: init.documentId } })).status).toBe("rejected");
    await expectAppError(getDocumentUrl(C.dentist, init.documentId, storage), "NOT_FOUND");
  });

  it("validates declared type and size before issuing an upload URL; missing upload is rejected", async () => {
    const storage = memoryStorage();
    await expectAppError(initDocumentUpload(C.dentist, patientId, xray({ mimeType: "text/html" }), storage), "VALIDATION");
    await expectAppError(initDocumentUpload(C.dentist, patientId, xray({ sizeBytes: String(30 * 1024 * 1024) }), storage), "VALIDATION");
    const init = await initDocumentUpload(C.dentist, patientId, xray({ kind: "pdf", mimeType: "application/pdf", fileName: "a.pdf" }), storage);
    await expectAppError(finalizeDocumentUpload(C.dentist, init.documentId, storage), "VALIDATION"); // nothing uploaded
  });

  it("only the uploader finalizes; receptionist and other clinics have no access; archiving hides", async () => {
    const storage = memoryStorage();
    const init = await initDocumentUpload(C.dentist, patientId, xray({ kind: "pdf", mimeType: "application/pdf", fileName: "nalaz.pdf" }), storage);
    storage.files.set(init.storageKey, PDF_BYTES);
    await expectAppError(finalizeDocumentUpload(C.assistant, init.documentId, storage), "FORBIDDEN");
    await finalizeDocumentUpload(C.dentist, init.documentId, storage);
    await expectAppError(listDocuments(C.receptionist, patientId), "FORBIDDEN");
    await expectAppError(initDocumentUpload(C.receptionist, patientId, xray(), storage), "FORBIDDEN");
    const other = await createTestClinic();
    await expectAppError(getDocumentUrl(other.owner, init.documentId, storage), "NOT_FOUND");
    await archiveDocument(C.dentist, init.documentId);
    expect((await listDocuments(C.dentist, patientId)).map((d) => d.id)).not.toContain(init.documentId);
    expect((await listDocuments(C.dentist, patientId, true)).map((d) => d.id)).toContain(init.documentId);
    expect(await getDocumentUrl(C.dentist, init.documentId, storage)).toBeTruthy(); // archived stays retrievable
  });

  it("detects file types by magic bytes", () => {
    expect(detectMime(PNG_BYTES)).toBe("image/png");
    expect(detectMime(PDF_BYTES)).toBe("application/pdf");
    expect(detectMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectMime(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(detectMime(new TextEncoder().encode("GIF89a"))).toBeNull();
  });
});

describe("money", () => {
  it("parses Serbian and international formats exactly", () => {
    expect(parseAmount("1.500,50")).toBe("1500.50");
    expect(parseAmount("1500.5")).toBe("1500.50");
    expect(parseAmount("1 500")).toBe("1500.00");
    expect(parseAmount("12.000")).toBe("12000.00");
    expect(parseAmount("0,1")).toBe("0.10");
    expect(parseAmount("4500 RSD")).toBe("4500.00");
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("1,2,3")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });
  it("sums without floating point drift", () => {
    expect(fromPara(sumPara(["0.10", "0.20"]))).toBe("0.30");
    expect(fromPara(sumPara(Array(10).fill("0.10")))).toBe("1.00");
    expect(fromPara(sumPara(["100.00", "-100.01"]))).toBe("-0.01");
  });
});

describe("patient finance", () => {
  it("computes charged, paid, balance and planned with clear definitions", async () => {
    const pid = (await createPatient(C.owner, patientInput({ firstName: "Finansije" }))).id;
    const visit = await startVisit(C.dentist, pid, { providerId: C.providerId });
    await recordTreatment(C.dentist, visit.id, { toothNumber: "36", description: "Ispun", price: "4.500,10" });
    const t2 = await recordTreatment(C.dentist, visit.id, { description: "Kamenac", price: "2000" });
    const plan = await createPlan(C.dentist, pid, { title: "Plan" });
    await addPlanItem(C.dentist, plan.id, { toothNumber: "21", description: "Krunica", price: "30000" });
    await addPlanItem(C.dentist, plan.id, { toothNumber: "22", description: "Bez cene" });

    const p1 = await recordPayment(C.receptionist, pid, { amount: "3000", method: "cash", paidAt: "2026-01-10" });
    await recordPayment(C.receptionist, pid, { amount: "1.000,05", method: "card", paidAt: "2026-01-10" });
    let f = await getPatientFinance(C.receptionist, pid);
    expect(f.totals).toEqual({ charged: "6500.10", paid: "4000.05", balance: "2500.05", planned: "30000.00", unpricedPlanned: 1 });

    await voidTreatment(C.dentist, t2.id, { reason: "Nije urađeno" });
    await voidPayment(C.receptionist, p1.id, { reason: "Pogrešan pacijent" });
    f = await getPatientFinance(C.accountant, pid);
    expect(f.totals).toMatchObject({ charged: "4500.10", paid: "1000.05", balance: "3500.05" });
    expect(f.payments).toHaveLength(2); // voided entries remain visible
    await expectAppError(voidPayment(C.receptionist, p1.id, { reason: "x" }), "CONFLICT");
  });

  it("validates payments and enforces permissions", async () => {
    await expectAppError(recordPayment(C.receptionist, patientId, { amount: "0", method: "cash", paidAt: "2026-01-01" }), "VALIDATION");
    await expectAppError(recordPayment(C.receptionist, patientId, { amount: "100", method: "bitcoin", paidAt: "2026-01-01" }), "VALIDATION");
    await expectAppError(recordPayment(C.receptionist, patientId, { amount: "100", method: "cash", paidAt: "2999-01-01" }), "CONFLICT");
    await expectAppError(recordPayment(C.dentist, patientId, { amount: "100", method: "cash", paidAt: "2026-01-01" }), "FORBIDDEN");
    await expectAppError(getPatientFinance(C.assistant, patientId), "FORBIDDEN");
    const other = await createTestClinic();
    await expectAppError(getPatientFinance(other.owner, patientId), "NOT_FOUND");
    await expectAppError(recordPayment(other.owner, patientId, { amount: "100", method: "cash", paidAt: "2026-01-01" }), "NOT_FOUND");
  });
});

describe("procedure catalog", () => {
  it("new clinics get a default catalog without prices; only managers can edit", async () => {
    const list = await listProcedures(C.dentist);
    expect(list.length).toBeGreaterThan(10);
    expect(list.every((p) => p.defaultPrice === null)).toBe(true);
    await expectAppError(saveProcedure(C.dentist, list[0].id, { name: list[0].name, scope: "tooth", defaultPrice: "100" }), "FORBIDDEN");
    const saved = await saveProcedure(C.owner, list[0].id, { name: list[0].name, scope: list[0].scope, defaultPrice: "2.500,00", active: "on" });
    expect(saved.defaultPrice?.toString()).toBe("2500");
    await expectAppError(saveProcedure(C.owner, null, { name: list[1].name, scope: "tooth" }), "VALIDATION");
    await expectAppError(listProcedures(C.receptionist).then(() => listProcedures({ ...C.receptionist, permissions: new Set() })), "FORBIDDEN");
  });
});

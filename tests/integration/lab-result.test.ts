import { beforeAll, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { createLabProtocol, getLabProtocol } from "@/server/services/lab/protocols";
import { markLabAnalysisDone, saveLabResult } from "@/server/services/lab/results";
import { emailLabResult, getLabResultPdf } from "@/server/services/lab/result";
import { getLabResultFooter, saveLabResultFooter } from "@/server/services/lab/catalog";
import type { Mailer } from "@/server/email/mailer";
import type { EmailContent } from "@/server/email/templates";
import { BIOHEM_ANTIBIOTIC_GROUPS } from "@/lib/lab/biohem-catalog";
import { createFreeLab, createTestLab, expectAppError, memoryStorage, patientInput, type TestLab } from "../helpers";

let L: TestLab;
let urine: string;
const storage = memoryStorage();

function fakeMailer(configured = true) {
  const sent: { to: string; content: EmailContent }[] = [];
  const mailer: Mailer & { sent: typeof sent } = {
    sent,
    isConfigured: () => configured,
    async send(to, content) {
      sent.push({ to, content });
    },
  };
  return mailer;
}

async function completedProtocol(email: string | null, susceptibilityCount = 3) {
  const patientId = (await createPatient(L.owner, patientInput({ firstName: "Nalaz", email }))).id;
  const p = await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine] });
  const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;
  const antibiotics = BIOHEM_ANTIBIOTIC_GROUPS.flatMap((g) => g.antibiotics).slice(0, susceptibilityCount);
  await saveLabResult(L.technician, analysis.id, {
    result: "positive", comment: "Kontrola posle terapije.",
    isolates: [{ organismName: "Streptococcus β haemolyticus grupe C", colonyCount: ">10^5 CFU/ml", susceptibilities: antibiotics.map((name, i) => ({ antibioticName: name, value: ["R", "I", "S"][i % 3] })) }],
  });
  await markLabAnalysisDone(L.technician, analysis.id);
  return p;
}

beforeAll(async () => {
  L = await createTestLab("Nalazi");
  urine = (await tenantDb(L.tenantId).labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;
});

describe("the result PDF", () => {
  it("is not issued while analyses are still in work", async () => {
    const patientId = (await createPatient(L.owner, patientInput({ firstName: "Nije gotovo" }))).id;
    const p = await createLabProtocol(L.receptionist, { patientId, testTypeIds: [urine] });

    await expectAppError(getLabResultPdf(L.technician, p.id, storage), "CONFLICT");
  });

  it("is a PDF named after the protocol number", async () => {
    const p = await completedProtocol(null);

    const pdf = await getLabResultPdf(L.technician, p.id, storage);

    expect(new TextDecoder().decode(pdf.bytes.slice(0, 5))).toBe("%PDF-");
    expect(pdf.filename).toBe(`nalaz-${String(p.number).padStart(6, "0")}-${p.year}.pdf`);
    expect((await PDFDocument.load(pdf.bytes)).getPageCount()).toBe(1);
  });

  it("continues on a new page when the antibiogram is long", async () => {
    const p = await completedProtocol(null, 90);

    const pdf = await getLabResultPdf(L.technician, p.id, storage);

    expect((await PDFDocument.load(pdf.bytes)).getPageCount()).toBeGreaterThan(1);
  });

  it("another laboratory cannot get it", async () => {
    const p = await completedProtocol(null);
    const other = await createTestLab("Tuđi nalaz");

    await expectAppError(getLabResultPdf(other.owner, p.id, storage), "NOT_FOUND");
  });
});

describe("sending the result by e-mail", () => {
  it("sends the PDF to the patient and records that it was sent, without the address", async () => {
    const p = await completedProtocol("pacijent@test.medora.local");
    const mailer = fakeMailer();

    await emailLabResult(L.receptionist, p.id, { mailer, storage });

    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe("pacijent@test.medora.local");
    expect(mailer.sent[0].content.attachments?.[0].filename).toMatch(/^nalaz-\d{6}-\d{4}\.pdf$/);
    const entry = await prisma.auditLog.findFirstOrThrow({ where: { tenantId: L.tenantId, action: "lab.result_emailed", entityId: p.id } });
    expect(JSON.stringify(entry)).not.toContain("pacijent@test");
  });

  it("on Free stops after 20 in 24 hours, then works again the next day", async () => {
    const lab = await createFreeLab("Slanje Free");
    const patientId = (await createPatient(lab.owner, patientInput({ email: "free@test.medora.local" }))).id;
    const testTypeId = (await tenantDb(lab.tenantId).labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;
    const p = await createLabProtocol(lab.owner, { patientId, testTypeIds: [testTypeId] });
    const [analysis] = (await getLabProtocol(lab.owner, p.id)).analyses;
    await saveLabResult(lab.owner, analysis.id, { result: "negative", comment: "Sterilan." });
    await markLabAnalysisDone(lab.owner, analysis.id);
    const now = new Date("2026-12-18T09:00:00Z");
    const nextDay = new Date("2026-12-19T09:00:01Z");
    const mailer = fakeMailer();
    await prisma.productEvent.createMany({
      data: Array.from({ length: 19 }, () => ({ tenantId: lab.tenantId, event: "lab_result_email_requested", createdAt: now })),
    });

    await emailLabResult(lab.owner, p.id, { mailer, storage, now });
    await expectAppError(emailLabResult(lab.owner, p.id, { mailer, storage, now }), "CONFLICT");
    expect(mailer.sent).toHaveLength(1);

    await emailLabResult(lab.owner, p.id, { mailer, storage, now: nextDay });
    expect(mailer.sent).toHaveLength(2);
  });

  it("needs the patient's e-mail address", async () => {
    const p = await completedProtocol(null);

    await expectAppError(emailLabResult(L.receptionist, p.id, { mailer: fakeMailer(), storage }), "VALIDATION");
  });

  it("says so when e-mail is not set up", async () => {
    const p = await completedProtocol("drugi@test.medora.local");

    await expectAppError(emailLabResult(L.receptionist, p.id, { mailer: fakeMailer(false), storage }), "CONFLICT");
  });
});

describe("the text under the result", () => {
  it("the owner sets it; a technician cannot", async () => {
    await saveLabResultFooter(L.owner, { footer: "Rezultat verifikovao: [ime]\nVaži bez pečata i potpisa" });

    expect(await getLabResultFooter(L.technician)).toBe("Rezultat verifikovao: [ime]\nVaži bez pečata i potpisa");
    await expectAppError(saveLabResultFooter(L.technician, { footer: "x" }), "FORBIDDEN");
  });
});

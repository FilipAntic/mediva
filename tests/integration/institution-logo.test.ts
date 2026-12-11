import { beforeAll, describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { tenantDb } from "@/server/db/tenant-db";
import { deleteSitePhoto, finalizeSitePhotoUpload, findClinicLogoId, getClinicLogoPreview, initSitePhotoUpload } from "@/server/services/site/site-photos";
import { createPatient } from "@/server/services/patients";
import { createLabProtocol, getLabProtocol } from "@/server/services/lab/protocols";
import { markLabAnalysisDone, saveLabResult } from "@/server/services/lab/results";
import { getLabResultPdf } from "@/server/services/lab/result";
import type { TenantContext } from "@/server/auth/context";
import { createTestLab, expectAppError, memoryStorage, patientInput, type TestLab } from "../helpers";

/** A real 1×1 PNG, so the result PDF can embed it. */
const TINY_PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

let L: TestLab;
const storage = memoryStorage();

async function uploadLogo(ctx: TenantContext, bytes = TINY_PNG) {
  const { photoId } = await initSitePhotoUpload(ctx, { kind: "logo", mimeType: "image/png", sizeBytes: bytes.byteLength }, storage);
  const row = await tenantDb(ctx.tenantId).sitePhoto.findUniqueOrThrow({ where: { id: photoId } });
  storage.files.set(row.storageKey, bytes);
  await finalizeSitePhotoUpload(ctx, photoId, storage);
  return photoId;
}

beforeAll(async () => {
  L = await createTestLab("Logo ustanove");
});

describe("the institution's logo", () => {
  it("a laboratory owner uploads it without having a website", async () => {
    const id = await uploadLogo(L.owner);

    expect(await findClinicLogoId(L.owner)).toBe(id);
    expect((await getClinicLogoPreview(L.owner, storage))?.id).toBe(id);
  });

  it("a new logo replaces the old one", async () => {
    const first = await uploadLogo(L.owner);
    const second = await uploadLogo(L.owner);

    expect(await findClinicLogoId(L.owner)).toBe(second);
    expect(await tenantDb(L.tenantId).sitePhoto.findUnique({ where: { id: first } })).toBeNull();
  });

  it("is printed on the laboratory result", async () => {
    await uploadLogo(L.owner);
    const patientId = (await createPatient(L.owner, patientInput({ firstName: "Logo" }))).id;
    const urine = (await tenantDb(L.tenantId).labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;
    const p = await createLabProtocol(L.owner, { patientId, testTypeIds: [urine] });
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;
    await saveLabResult(L.owner, analysis.id, { result: "negative" });
    await markLabAnalysisDone(L.owner, analysis.id);

    const pdf = await getLabResultPdf(L.owner, p.id, storage);

    const doc = await PDFDocument.load(pdf.bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(new TextDecoder("latin1").decode(pdf.bytes)).toContain("/Subtype /Image");
  });

  it("a damaged logo does not stop the result", async () => {
    await uploadLogo(L.owner, Uint8Array.from([...TINY_PNG.slice(0, 16), 1, 2, 3]));
    const patientId = (await createPatient(L.owner, patientInput({ firstName: "Pokvaren logo" }))).id;
    const urine = (await tenantDb(L.tenantId).labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;
    const p = await createLabProtocol(L.owner, { patientId, testTypeIds: [urine] });
    const [analysis] = (await getLabProtocol(L.owner, p.id)).analyses;
    await saveLabResult(L.owner, analysis.id, { result: "negative" });
    await markLabAnalysisDone(L.owner, analysis.id);

    await expect(getLabResultPdf(L.owner, p.id, storage)).resolves.toBeTruthy();
  });

  it("other website photos still need the website module", async () => {
    await expectAppError(initSitePhotoUpload(L.owner, { kind: "cover", mimeType: "image/jpeg", sizeBytes: 100 }, storage), "FORBIDDEN");
  });

  it("staff without institution settings cannot change it", async () => {
    await expectAppError(initSitePhotoUpload(L.technician, { kind: "logo", mimeType: "image/png", sizeBytes: 100 }, storage), "FORBIDDEN");
    const id = await uploadLogo(L.owner);
    await expectAppError(deleteSitePhoto(L.technician, id, storage), "FORBIDDEN");
  });

  it("the owner removes it", async () => {
    const id = await uploadLogo(L.owner);

    await deleteSitePhoto(L.owner, id, storage);

    expect(await findClinicLogoId(L.owner)).toBeNull();
  });
});

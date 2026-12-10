import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { deleteSitePhoto, finalizeSitePhotoUpload, findClinicLogoId, initSitePhotoUpload, listSitePhotos, readClinicLogo, readPublicSitePhoto } from "@/server/services/site/site-photos";
import { getPublishedSite, hideSite, publishSite, saveSiteSettings } from "@/server/services/site/site";
import { getUsage } from "@/server/services/usage";
import type { TenantContext } from "@/server/auth/context";
import { createFreeClinic, createTestClinic, ctxFor, expectAppError, memoryStorage, PDF_BYTES, PNG_BYTES } from "../helpers";

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);
const noRefresh = async () => {};

/** Simulates the browser: start the upload, "upload" the bytes to storage, finish. */
async function upload(ctx: TenantContext, storage: ReturnType<typeof memoryStorage>, input: Record<string, unknown>, bytes: Uint8Array = JPEG_BYTES) {
  const { photoId } = await initSitePhotoUpload(ctx, { mimeType: "image/jpeg", sizeBytes: bytes.byteLength, ...input }, storage);
  const row = await prisma.sitePhoto.findUniqueOrThrow({ where: { id: photoId } });
  storage.files.set(row.storageKey, bytes);
  return finalizeSitePhotoUpload(ctx, photoId, storage);
}

async function publishedClinic() {
  const C = await createTestClinic();
  const slug = `p-${randomUUID().slice(0, 8)}`;
  await saveSiteSettings(C.owner, { slug, look: "svetao", color: "teal", showHours: "on", showServices: "on", showTeam: "on", showRequestButton: "on" });
  await publishSite(C.owner, noRefresh);
  return { ...C, slug };
}

describe("site photos — rules", () => {
  it("is part of the website feature (a Free clinic gets a plan prompt)", async () => {
    const F = await createFreeClinic();
    await expectAppError(initSitePhotoUpload(F.owner, { kind: "gallery", mimeType: "image/jpeg", sizeBytes: 100 }, memoryStorage()), "PLAN_LIMIT");
  });

  it("limits the number of gallery photos by plan (cover and dentist photos don't count)", async () => {
    const C = await createTestClinic();
    await prisma.subscription.update({ where: { tenantId: C.tenantId }, data: { overrides: { limits: { sitePhotos: 1 } } } });
    const owner = await ctxFor(C.owner.userId, C.tenantId);
    const storage = memoryStorage();
    await upload(owner, storage, { kind: "gallery" });
    const err = await expectAppError(initSitePhotoUpload(owner, { kind: "gallery", mimeType: "image/jpeg", sizeBytes: 100 }, storage), "PLAN_LIMIT");
    expect(err.details).toMatchObject({ limit: "sitePhotos", max: 1 });
    await upload(owner, storage, { kind: "cover" });
    expect((await getUsage(C.tenantId)).sitePhotos).toBe(1);
  });

  it("counts photos toward the storage limit", async () => {
    const C = await createTestClinic();
    await prisma.subscription.update({ where: { tenantId: C.tenantId }, data: { overrides: { limits: { storageMb: 1 } } } });
    const owner = await ctxFor(C.owner.userId, C.tenantId);
    await expectAppError(initSitePhotoUpload(owner, { kind: "gallery", mimeType: "image/jpeg", sizeBytes: 2 * 1024 * 1024 }, memoryStorage()), "PLAN_LIMIT");
    await upload(owner, memoryStorage(), { kind: "cover" });
    expect((await getUsage(C.tenantId)).storageMb).toBeGreaterThan(0);
  });

  it("rejects a file that is not really the declared image, and a missing upload; nothing is kept", async () => {
    const C = await createTestClinic();
    const storage = memoryStorage();
    await expectAppError(upload(C.owner, storage, { kind: "gallery" }, PDF_BYTES), "VALIDATION");
    const { photoId } = await initSitePhotoUpload(C.owner, { kind: "gallery", mimeType: "image/png", sizeBytes: 10 }, storage);
    await expectAppError(finalizeSitePhotoUpload(C.owner, photoId, storage), "VALIDATION");
    expect(await prisma.sitePhoto.count({ where: { tenantId: C.tenantId } })).toBe(0);
    expect(storage.files.size).toBe(0); // the rejected upload's file was removed
    await expectAppError(initSitePhotoUpload(C.owner, { kind: "gallery", mimeType: "application/pdf", sizeBytes: 10 }, storage), "VALIDATION");
  });

  it("a new cover replaces the old one and removes its file", async () => {
    const C = await createTestClinic();
    const storage = memoryStorage();
    const first = await upload(C.owner, storage, { kind: "cover" });
    await upload(C.owner, storage, { kind: "cover" });
    const covers = (await listSitePhotos(C.owner)).filter((p) => p.kind === "cover");
    expect(covers).toHaveLength(1);
    expect(covers[0].id).not.toBe(first.photoId);
    expect(storage.removed).toContain(`${C.tenantId}/${first.photoId}`);
  });

  it("dentist photos belong to the clinic's own dentists, one each", async () => {
    const C = await createTestClinic();
    const other = await createTestClinic();
    const storage = memoryStorage();
    await expectAppError(initSitePhotoUpload(C.owner, { kind: "dentist", providerId: other.providerId, mimeType: "image/jpeg", sizeBytes: 10 }, storage), "NOT_FOUND");
    await expectAppError(initSitePhotoUpload(C.owner, { kind: "dentist", mimeType: "image/jpeg", sizeBytes: 10 }, storage), "VALIDATION");
    await upload(C.owner, storage, { kind: "dentist", providerId: C.providerId });
    await upload(C.owner, storage, { kind: "dentist", providerId: C.providerId });
    expect((await listSitePhotos(C.owner)).filter((p) => p.kind === "dentist")).toHaveLength(1);
  });

  it("another clinic cannot finish, delete or see the photos", async () => {
    const C = await createTestClinic();
    const other = await createTestClinic();
    const storage = memoryStorage();
    const { photoId } = await upload(C.owner, storage, { kind: "gallery" });
    await expectAppError(deleteSitePhoto(other.owner, photoId, storage), "NOT_FOUND");
    await expectAppError(finalizeSitePhotoUpload(other.owner, photoId, storage), "NOT_FOUND");
    expect(await listSitePhotos(other.owner)).toEqual([]);
  });
});

describe("site photos — public site", () => {
  it("are served only for a published site, and disappear when deleted or hidden", async () => {
    const C = await publishedClinic();
    const storage = memoryStorage();
    const cover = await upload(C.owner, storage, { kind: "cover" });
    const dentist = await upload(C.owner, storage, { kind: "dentist", providerId: C.providerId });
    const site = (await getPublishedSite(C.slug))!;
    expect(site.coverPhoto).toBe(`/site-photos/${C.slug}/${cover.photoId}`);
    expect(site.dentists?.some((d) => d.photo === `/site-photos/${C.slug}/${dentist.photoId}`)).toBe(true);

    const served = await readPublicSitePhoto(C.slug, cover.photoId, storage);
    expect(served?.mimeType).toBe("image/jpeg");
    expect(await readPublicSitePhoto("ne-postoji-xyz", cover.photoId, storage)).toBeNull();

    await deleteSitePhoto(C.owner, dentist.photoId, storage);
    expect(await readPublicSitePhoto(C.slug, dentist.photoId, storage)).toBeNull();
    await hideSite(C.owner, noRefresh);
    expect(await readPublicSitePhoto(C.slug, cover.photoId, storage)).toBeNull();
  });

  it("never serves another clinic's photo under this site's address", async () => {
    const A = await publishedClinic();
    const B = await publishedClinic();
    const storage = memoryStorage();
    const bPhoto = await upload(B.owner, storage, { kind: "gallery" });
    expect(await readPublicSitePhoto(A.slug, bPhoto.photoId, storage)).toBeNull();
  });
});

describe("clinic logo in the app menu", () => {
  const uploadLogo = (ctx: TenantContext, storage: ReturnType<typeof memoryStorage>) =>
    upload(ctx, storage, { kind: "logo", mimeType: "image/png" }, PNG_BYTES);

  it("has no logo until one is uploaded, then every member (also reception) gets its bytes", async () => {
    const C = await createTestClinic();
    const storage = memoryStorage();
    expect(await findClinicLogoId(C.receptionist)).toBeNull();
    await uploadLogo(C.owner, storage);
    const logoId = await findClinicLogoId(C.receptionist);
    expect(logoId).toBeTruthy();
    expect(await readClinicLogo(C.receptionist, logoId!, storage)).toEqual({ bytes: PNG_BYTES, mimeType: "image/png" });
  });

  it("shows the newest logo after a replacement", async () => {
    const C = await createTestClinic();
    const storage = memoryStorage();
    await uploadLogo(C.owner, storage);
    const first = await findClinicLogoId(C.owner);
    await uploadLogo(C.owner, storage);
    const second = await findClinicLogoId(C.owner);
    expect(second).not.toBe(first);
  });

  it("never serves another clinic's logo, or a photo that is not a logo", async () => {
    const C = await createTestClinic();
    const other = await createTestClinic();
    const storage = memoryStorage();
    await uploadLogo(C.owner, storage);
    const logoId = (await findClinicLogoId(C.owner))!;
    expect(await readClinicLogo(other.owner, logoId, storage)).toBeNull();
    await upload(C.owner, storage, { kind: "cover" });
    const cover = await prisma.sitePhoto.findFirstOrThrow({ where: { tenantId: C.tenantId, kind: "cover" } });
    expect(await readClinicLogo(C.owner, cover.id, storage)).toBeNull();
  });
});

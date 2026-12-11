import { tenantDb } from "../../db/tenant-db";
import { audit } from "../../audit";
import { AppError, conflict, notFound } from "../../errors";
import { parseInput } from "../../validate";
import { assertPermission, type TenantContext } from "../../auth/context";
import { detectMime, type FileStorage } from "../../storage/types";
import { SITE_PHOTO_MAX_BYTES, SITE_PHOTO_MIME_TYPES, sitePhotoInitSchema } from "@/lib/validation";
import { assertWithinLimit } from "../usage";
import { assertCanManageSite, findLiveSite } from "./site";

/**
 * Photos on the clinic's public website: a cover, a gallery (count limited by the plan) and one photo per dentist.
 * Upload is two-step like patient documents (signed upload URL, then a server-side check of the real bytes), but in
 * a separate private bucket. A new cover or dentist photo replaces the previous one.
 */
const BYTES_PER_MB = 1024 * 1024;

const PREVIEW_URL_TTL_SEC = 600;

/**
 * The logo belongs to the institution (app menu, printed plans, laboratory results), so managing the
 * institution's settings is enough; every other photo is part of the website and needs that module.
 */
function assertCanManagePhoto(ctx: TenantContext, kind: string) {
  if (kind === "logo") assertPermission(ctx, "clinic.settings.manage");
  else assertCanManageSite(ctx);
}

/** The institution's logo with a short-lived preview URL, for the settings page. */
export async function getClinicLogoPreview(ctx: TenantContext, storage: FileStorage) {
  assertPermission(ctx, "clinic.settings.manage");
  const logo = await tenantDb(ctx.tenantId).sitePhoto.findFirst({
    where: { kind: "logo", status: "ready" },
    orderBy: { createdAt: "desc" },
    select: { id: true, storageKey: true },
  });
  return logo ? { id: logo.id, previewUrl: await storage.signedDownloadUrl(logo.storageKey, PREVIEW_URL_TTL_SEC) } : null;
}

/** Ready photos for the setup screens. With storage, each gets a short-lived preview URL (the bucket is private). */
export async function listSitePhotos(ctx: TenantContext, storage?: FileStorage) {
  assertCanManageSite(ctx);
  const photos = await tenantDb(ctx.tenantId).sitePhoto.findMany({
    where: { status: "ready" },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, kind: true, providerId: true, sizeBytes: true, storageKey: true },
  });
  return Promise.all(photos.map(async ({ storageKey, ...p }) => ({
    ...p,
    previewUrl: storage ? await storage.signedDownloadUrl(storageKey, PREVIEW_URL_TTL_SEC) : null,
  })));
}

/** Step 1: check limits, record a pending photo and hand out a signed upload URL for exactly its key. */
export async function initSitePhotoUpload(ctx: TenantContext, raw: unknown, storage: FileStorage) {
  const input = parseInput(sitePhotoInitSchema, raw);
  assertCanManagePhoto(ctx, input.kind);
  const db = tenantDb(ctx.tenantId);
  if (input.kind === "dentist") {
    const provider = await db.provider.findUnique({ where: { id: input.providerId! }, select: { id: true } });
    if (!provider) throw notFound("Stomatolog nije pronađen.");
  }
  const id = crypto.randomUUID();
  const storageKey = `${ctx.tenantId}/${id}`;
  await db.$transaction(async (tx) => {
    await assertWithinLimit(tx, ctx, "storageMb", input.sizeBytes / BYTES_PER_MB);
    if (input.kind === "gallery") await assertWithinLimit(tx, ctx, "sitePhotos");
    await tx.sitePhoto.create({
      data: {
        id, tenantId: ctx.tenantId, kind: input.kind, providerId: input.kind === "dentist" ? input.providerId : null,
        storageKey, mimeType: input.mimeType, sizeBytes: input.sizeBytes, createdById: ctx.userId,
      },
    });
  });
  const upload = await storage.createUploadUrl(storageKey);
  return { photoId: id, storageKey, ...upload };
}

/** Step 2: verify what was really uploaded (type by magic bytes, size), then publish it and drop what it replaces. */
export async function finalizeSitePhotoUpload(ctx: TenantContext, photoId: string, storage: FileStorage) {
  assertPermission(ctx, "clinic.settings.manage");
  const db = tenantDb(ctx.tenantId);
  const photo = await db.sitePhoto.findUnique({ where: { id: photoId } });
  if (!photo) throw notFound("Fotografija nije pronađena.");
  assertCanManagePhoto(ctx, photo.kind);
  if (photo.status !== "pending") throw conflict("Fotografija je već obrađena.");
  if (photo.createdById !== ctx.userId) throw new AppError("FORBIDDEN", "Otpremanje je započeo drugi korisnik.");

  const bytes = await storage.read(photo.storageKey);
  const reject = async (message: string) => {
    if (bytes) await storage.remove(photo.storageKey);
    await db.sitePhoto.delete({ where: { id: photoId } });
    return new AppError("VALIDATION", message);
  };
  if (!bytes) throw await reject("Fotografija nije otpremljena.");
  if (bytes.byteLength === 0 || bytes.byteLength > SITE_PHOTO_MAX_BYTES) throw await reject("Fotografija je prevelika (najviše 5 MB).");
  const actual = detectMime(bytes.subarray(0, 16));
  if (actual !== photo.mimeType || !(SITE_PHOTO_MIME_TYPES as readonly string[]).includes(actual)) {
    throw await reject("Fajl nije fotografija u formatu JPG, PNG ili WEBP.");
  }

  const replaced = await db.$transaction(async (tx) => {
    const previous = photo.kind === "gallery" ? [] : await tx.sitePhoto.findMany({
      where: { id: { not: photoId }, kind: photo.kind, ...(photo.kind === "dentist" ? { providerId: photo.providerId } : {}) },
      select: { id: true, storageKey: true },
    });
    if (previous.length) await tx.sitePhoto.deleteMany({ where: { id: { in: previous.map((p) => p.id) } } });
    const last = photo.kind === "gallery"
      ? await tx.sitePhoto.aggregate({ where: { kind: "gallery", status: "ready" }, _max: { sortOrder: true } })
      : null;
    await tx.sitePhoto.update({
      where: { id: photoId },
      data: { status: "ready", sizeBytes: bytes.byteLength, sortOrder: (last?._max.sortOrder ?? -1) + 1 },
    });
    await audit(ctx, { action: "site.photo_added", entityType: "SitePhoto", entityId: photoId, metadata: { kind: photo.kind } }, tx);
    return previous;
  });
  for (const old of replaced) await storage.remove(old.storageKey);
  return { photoId, kind: photo.kind };
}

export async function deleteSitePhoto(ctx: TenantContext, photoId: string, storage: FileStorage) {
  assertPermission(ctx, "clinic.settings.manage");
  const db = tenantDb(ctx.tenantId);
  const photo = await db.sitePhoto.findUnique({ where: { id: photoId }, select: { id: true, storageKey: true, kind: true } });
  if (!photo) throw notFound("Fotografija nije pronađena.");
  assertCanManagePhoto(ctx, photo.kind);
  await db.$transaction(async (tx) => {
    await tx.sitePhoto.delete({ where: { id: photoId } });
    await audit(ctx, { action: "site.photo_removed", entityType: "SitePhoto", entityId: photoId, metadata: { kind: photo.kind } }, tx);
  });
  await storage.remove(photo.storageKey);
}

/** The bytes of one ready photo of a live site (for the website's cached /site-photos route), or null. */
export async function readPublicSitePhoto(slug: string, photoId: string, storage: FileStorage) {
  const site = await findLiveSite(slug);
  if (!site) return null;
  const photo = await tenantDb(site.tenantId).sitePhoto.findUnique({ where: { id: photoId }, select: { status: true, storageKey: true, mimeType: true } });
  if (!photo || photo.status !== "ready") return null;
  const bytes = await storage.read(photo.storageKey);
  return bytes ? { bytes, mimeType: photo.mimeType } : null;
}

/** The clinic's own logo (uploaded for its website), shown next to the clinic name in the app. Any member may see it. */
export async function findClinicLogoId(ctx: TenantContext): Promise<string | null> {
  const logo = await tenantDb(ctx.tenantId).sitePhoto.findFirst({
    where: { kind: "logo", status: "ready" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return logo?.id ?? null;
}

/** The bytes of the clinic's logo, only for members of that clinic and only for a ready logo photo. */
export async function readClinicLogo(ctx: TenantContext, photoId: string, storage: FileStorage) {
  const photo = await tenantDb(ctx.tenantId).sitePhoto.findUnique({ where: { id: photoId }, select: { kind: true, status: true, storageKey: true, mimeType: true } });
  if (!photo || photo.kind !== "logo" || photo.status !== "ready") return null;
  const bytes = await storage.read(photo.storageKey);
  return bytes ? { bytes, mimeType: photo.mimeType } : null;
}

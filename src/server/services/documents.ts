import { tenantDb } from "../db/tenant-db";
import { assertPermission, type TenantContext } from "../auth/context";
import { audit } from "../audit";
import { AppError, conflict, notFound } from "../errors";
import { parseInput } from "../validate";
import { documentInitSchema, DOCUMENT_MAX_BYTES } from "@/lib/validation";
import { detectMime, type FileStorage } from "../storage/types";
import { requirePatient } from "./clinical/common";
import { assertWithinLimit } from "./usage";

const DOWNLOAD_URL_TTL_SEC = 60;

export async function listDocuments(ctx: TenantContext, patientId: string, includeArchived = false) {
  assertPermission(ctx, "documents.read");
  const db = tenantDb(ctx.tenantId);
  await requirePatient(db, patientId);
  return db.medicalDocument.findMany({
    where: { patientId, status: includeArchived ? { in: ["ready", "archived"] } : "ready" },
    orderBy: [{ takenAt: "desc" }, { createdAt: "desc" }],
  });
}

/** Step 1: register the document and issue a signed upload URL for the browser. */
export async function initDocumentUpload(ctx: TenantContext, patientId: string, raw: unknown, storage: FileStorage) {
  assertPermission(ctx, "documents.write");
  const input = parseInput(documentInitSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const patient = await requirePatient(db, patientId);
  if (patient.archivedAt) throw conflict("Pacijent je arhiviran.");
  const id = crypto.randomUUID();
  const storageKey = `${ctx.tenantId}/${patientId}/${id}`;
  const doc = await db.$transaction(async (tx) => {
    await assertWithinLimit(tx, ctx, "storageMb", input.sizeBytes / (1024 * 1024));
    const d = await tx.medicalDocument.create({
      data: {
        id,
        tenantId: ctx.tenantId,
        patientId,
        kind: input.kind,
        title: input.title,
        storageKey,
        originalName: input.fileName.slice(0, 200),
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        takenAt: input.takenAt ? new Date(`${input.takenAt}T00:00:00Z`) : null,
        toothNumbers: input.toothNumbers,
        uploadedById: ctx.userId,
      },
    });
    await audit(ctx, { action: "document.upload_started", entityType: "MedicalDocument", entityId: d.id, metadata: { patientId, kind: input.kind } }, tx);
    return d;
  });
  const upload = await storage.createUploadUrl(storageKey);
  return { documentId: doc.id, storageKey, ...upload };
}

/** Step 2: verify the uploaded object (real type by magic bytes, size) and publish it. */
export async function finalizeDocumentUpload(ctx: TenantContext, documentId: string, storage: FileStorage) {
  assertPermission(ctx, "documents.write");
  const db = tenantDb(ctx.tenantId);
  const doc = await db.medicalDocument.findUnique({ where: { id: documentId } });
  if (!doc) throw notFound("Dokument nije pronađen.");
  if (doc.status !== "pending") throw conflict("Dokument je već obrađen.");
  if (doc.uploadedById !== ctx.userId) throw new AppError("FORBIDDEN", "Otpremanje je započeo drugi korisnik.");

  const bytes = await storage.read(doc.storageKey);
  const reject = async (message: string) => {
    if (bytes) await storage.remove(doc.storageKey);
    await db.$transaction(async (tx) => {
      await tx.medicalDocument.update({ where: { id: documentId }, data: { status: "rejected" } });
      await audit(ctx, { action: "document.rejected", entityType: "MedicalDocument", entityId: documentId, metadata: { reason: message } }, tx);
    });
    return new AppError("VALIDATION", message);
  };
  if (!bytes) throw await reject("Fajl nije otpremljen.");
  if (bytes.byteLength === 0 || bytes.byteLength > DOCUMENT_MAX_BYTES) throw await reject("Neispravna veličina fajla.");
  const actual = detectMime(bytes.subarray(0, 16));
  if (actual !== doc.mimeType) throw await reject("Sadržaj fajla ne odgovara dozvoljenom formatu (JPG, PNG, WEBP, PDF).");

  return db.$transaction(async (tx) => {
    const ready = await tx.medicalDocument.update({ where: { id: documentId }, data: { status: "ready", sizeBytes: bytes.byteLength } });
    await audit(ctx, { action: "document.uploaded", entityType: "MedicalDocument", entityId: documentId, metadata: { patientId: doc.patientId } }, tx);
    return ready;
  });
}

/** Short-lived signed URL; every access is written to the audit log. */
export async function getDocumentUrl(ctx: TenantContext, documentId: string, storage: FileStorage, download = false) {
  assertPermission(ctx, "documents.read");
  const db = tenantDb(ctx.tenantId);
  const doc = await db.medicalDocument.findUnique({ where: { id: documentId } });
  if (!doc || (doc.status !== "ready" && doc.status !== "archived")) throw notFound("Dokument nije pronađen.");
  await audit(ctx, { action: "document.accessed", entityType: "MedicalDocument", entityId: documentId, metadata: { patientId: doc.patientId, download } });
  return storage.signedDownloadUrl(doc.storageKey, DOWNLOAD_URL_TTL_SEC, download ? doc.originalName : undefined);
}

/** Archive (hide). Documents are not deleted from storage: medical records have retention periods. */
export async function archiveDocument(ctx: TenantContext, documentId: string) {
  assertPermission(ctx, "documents.write");
  const db = tenantDb(ctx.tenantId);
  const doc = await db.medicalDocument.findUnique({ where: { id: documentId } });
  if (!doc || doc.status !== "ready") throw notFound("Dokument nije pronađen.");
  await db.$transaction(async (tx) => {
    await tx.medicalDocument.update({ where: { id: documentId }, data: { status: "archived", archivedAt: new Date() } });
    await audit(ctx, { action: "document.archived", entityType: "MedicalDocument", entityId: documentId }, tx);
  });
}

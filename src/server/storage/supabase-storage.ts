import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env";
import { DOCUMENT_BUCKET, type FileStorage } from "./types";
import { DOCUMENT_MAX_BYTES, DOCUMENT_MIME_TYPES } from "@/lib/validation";

function admin() {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

let bucketReady: Promise<void> | null = null;

/** Create the private bucket on first use if it does not exist (idempotent). */
function ensureBucket() {
  bucketReady ??= (async () => {
    const storage = admin().storage;
    const { data } = await storage.getBucket(DOCUMENT_BUCKET);
    if (data) return;
    const { error } = await storage.createBucket(DOCUMENT_BUCKET, {
      public: false,
      fileSizeLimit: DOCUMENT_MAX_BYTES,
      allowedMimeTypes: [...DOCUMENT_MIME_TYPES],
    });
    if (error && !/already exists/i.test(error.message)) {
      bucketReady = null;
      throw error;
    }
  })();
  return bucketReady;
}

export const supabaseStorage: FileStorage = {
  async createUploadUrl(key) {
    await ensureBucket();
    const { data, error } = await admin().storage.from(DOCUMENT_BUCKET).createSignedUploadUrl(key);
    if (error || !data) throw new Error(`createSignedUploadUrl failed: ${error?.message}`);
    return { signedUrl: data.signedUrl, token: data.token };
  },
  async read(key) {
    const { data, error } = await admin().storage.from(DOCUMENT_BUCKET).download(key);
    if (error || !data) return null;
    return new Uint8Array(await data.arrayBuffer());
  },
  async signedDownloadUrl(key, expiresInSec, downloadName) {
    const { data, error } = await admin()
      .storage.from(DOCUMENT_BUCKET)
      .createSignedUrl(key, expiresInSec, downloadName ? { download: downloadName } : undefined);
    if (error || !data) throw new Error(`createSignedUrl failed: ${error?.message}`);
    return data.signedUrl;
  },
  async remove(key) {
    await admin().storage.from(DOCUMENT_BUCKET).remove([key]);
  },
};

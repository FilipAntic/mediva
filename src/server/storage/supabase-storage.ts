import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env";
import { DOCUMENT_BUCKET, SITE_PHOTO_BUCKET, type FileStorage } from "./types";
import { DOCUMENT_MAX_BYTES, DOCUMENT_MIME_TYPES, SITE_PHOTO_MAX_BYTES, SITE_PHOTO_MIME_TYPES } from "@/lib/validation";

function admin() {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

interface BucketConfig {
  name: string;
  maxBytes: number;
  mimeTypes: readonly string[];
}

/** FileStorage on one PRIVATE Supabase bucket, created on first use (idempotent). */
function createSupabaseStorage(bucket: BucketConfig): FileStorage {
  let bucketReady: Promise<void> | null = null;
  const ensureBucket = () => {
    bucketReady ??= (async () => {
      const storage = admin().storage;
      const { data } = await storage.getBucket(bucket.name);
      if (data) return;
      const { error } = await storage.createBucket(bucket.name, { public: false, fileSizeLimit: bucket.maxBytes, allowedMimeTypes: [...bucket.mimeTypes] });
      if (error && !/already exists/i.test(error.message)) {
        bucketReady = null;
        throw error;
      }
    })();
    return bucketReady;
  };
  return {
    async createUploadUrl(key) {
      await ensureBucket();
      const { data, error } = await admin().storage.from(bucket.name).createSignedUploadUrl(key);
      if (error || !data) throw new Error(`createSignedUploadUrl failed for bucket ${bucket.name}: ${error?.message}`);
      return { signedUrl: data.signedUrl, token: data.token };
    },
    async read(key) {
      const { data, error } = await admin().storage.from(bucket.name).download(key);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },
    async signedDownloadUrl(key, expiresInSec, downloadName) {
      const { data, error } = await admin().storage.from(bucket.name).createSignedUrl(key, expiresInSec, downloadName ? { download: downloadName } : undefined);
      if (error || !data) throw new Error(`createSignedUrl failed for bucket ${bucket.name}: ${error?.message}`);
      return data.signedUrl;
    },
    async remove(key) {
      await admin().storage.from(bucket.name).remove([key]);
    },
  };
}

/** Patient documents and X-rays. */
export const supabaseStorage = createSupabaseStorage({ name: DOCUMENT_BUCKET, maxBytes: DOCUMENT_MAX_BYTES, mimeTypes: DOCUMENT_MIME_TYPES });
/** Public website photos: a separate bucket, so site code never touches patient files. */
export const sitePhotoStorage = createSupabaseStorage({ name: SITE_PHOTO_BUCKET, maxBytes: SITE_PHOTO_MAX_BYTES, mimeTypes: SITE_PHOTO_MIME_TYPES });

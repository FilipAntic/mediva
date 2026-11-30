/**
 * File storage abstraction. Production: Supabase Storage (private bucket). Tests: in-memory.
 * Uploads go directly from the browser to storage via a short-lived signed upload URL, so large
 * files never pass through the app server (Vercel request limit ~4.5 MB).
 */
export interface FileStorage {
  /** Signed URL + token the browser uses to upload exactly this key. */
  createUploadUrl(key: string): Promise<{ signedUrl: string; token: string }>;
  /** Object bytes, or null if missing. */
  read(key: string): Promise<Uint8Array | null>;
  /** Short-lived signed download URL. */
  signedDownloadUrl(key: string, expiresInSec: number, downloadName?: string): Promise<string>;
  remove(key: string): Promise<void>;
}

export const DOCUMENT_BUCKET = "medical-documents";
export const SITE_PHOTO_BUCKET = "site-photos";

/** Detect file type from magic bytes (never trust the extension or client MIME type). */
export function detectMime(bytes: Uint8Array): string | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

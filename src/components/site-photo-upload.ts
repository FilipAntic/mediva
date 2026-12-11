"use client";

import { createClient } from "@supabase/supabase-js";
import { SITE_PHOTO_BUCKET } from "@/server/storage/types";

const MAX_EDGE_PX = 2000;
const LOGO_MAX_EDGE_PX = 600;
const JPEG_QUALITY = 0.85;

export type PhotoTarget = { kind: "logo" } | { kind: "cover" } | { kind: "gallery" } | { kind: "dentist"; providerId: string };
type StepResult<T> = ({ ok: true } & T) | { ok: false; message: string };

export interface PhotoUploadActions {
  init(input: { kind: string; providerId?: string | null; mimeType: string; sizeBytes: number }): Promise<StepResult<{ photoId: string; storageKey: string; token: string }>>;
  finalize(photoId: string): Promise<StepResult<object>>;
}

/**
 * Resize in the browser before uploading: smaller files, faster pages, and re-encoding drops hidden metadata
 * (camera, GPS location) that phone photos carry. Logos keep transparency (PNG); photos become JPEG.
 */
async function prepareImage(file: File, type: "image/jpeg" | "image/png"): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const maxEdge = type === "image/png" ? LOGO_MAX_EDGE_PX : MAX_EDGE_PX;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), type, JPEG_QUALITY));
}

/** Prepares, uploads with a one-time signed token, and has the server check the file. Returns an error message or null. */
export async function uploadSitePhoto(file: File, target: PhotoTarget, actions: PhotoUploadActions): Promise<string | null> {
  const mimeType = target.kind === "logo" ? "image/png" : "image/jpeg";
  const blob = await prepareImage(file, mimeType);
  const init = await actions.init({ kind: target.kind, providerId: target.kind === "dentist" ? target.providerId : null, mimeType, sizeBytes: blob.size });
  if (!init.ok) return init.message;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.storage.from(SITE_PHOTO_BUCKET).uploadToSignedUrl(init.storageKey, init.token, blob, { contentType: mimeType });
  if (error) return "Otpremanje nije uspelo. Proverite vezu i pokušajte ponovo.";
  const fin = await actions.finalize(init.photoId);
  return fin.ok ? null : fin.message;
}

"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { toActionError } from "@/server/action";
import { deleteSitePhoto, finalizeSitePhotoUpload, initSitePhotoUpload } from "@/server/services/site/site-photos";
import { refreshSiteIfPublished } from "@/server/services/site/site";
import { refreshSiteCache } from "@/server/site-links";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import type { TenantContext } from "@/server/auth/context";

type StepResult<T> = ({ ok: true } & T) | { ok: false; message: string };

function stepError(e: unknown): { ok: false; message: string } {
  const state = toActionError(e);
  if (state.status !== "error") return { ok: false, message: "Došlo je do greške." };
  return { ok: false, message: Object.values(state.fieldErrors ?? {})[0] ?? state.message };
}

/** The logo is in the menu of every page and, for clinics with a website, on the site. */
async function afterLogoChange(ctx: TenantContext) {
  revalidatePath("/", "layout");
  if (ctx.modules.has("website")) await refreshSiteIfPublished(ctx, refreshSiteCache);
}

export async function initLogoUploadAction(input: { mimeType: string; sizeBytes: number }): Promise<StepResult<{ photoId: string; storageKey: string; token: string }>> {
  try {
    const ctx = await getActionContext();
    const r = await initSitePhotoUpload(ctx, { kind: "logo", mimeType: input.mimeType, sizeBytes: input.sizeBytes }, sitePhotoStorage);
    return { ok: true, photoId: r.photoId, storageKey: r.storageKey, token: r.token };
  } catch (e) {
    return stepError(e);
  }
}

export async function finalizeLogoUploadAction(photoId: string): Promise<StepResult<object>> {
  try {
    const ctx = await getActionContext();
    await finalizeSitePhotoUpload(ctx, photoId, sitePhotoStorage);
    await afterLogoChange(ctx);
    return { ok: true };
  } catch (e) {
    return stepError(e);
  }
}

export async function deleteLogoAction(photoId: string): Promise<StepResult<object>> {
  try {
    const ctx = await getActionContext();
    await deleteSitePhoto(ctx, photoId, sitePhotoStorage);
    await afterLogoChange(ctx);
    return { ok: true };
  } catch (e) {
    return stepError(e);
  }
}

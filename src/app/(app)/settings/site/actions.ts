"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { checkSlugAvailability, hideSite, markSiteRequestHandled, publishSite, saveSiteSettings, type SlugAvailability } from "@/server/services/site/site";
import { refreshSiteCache } from "@/server/site-links";
import { refreshSiteIfPublished } from "@/server/services/site/site";
import { deleteSitePhoto, finalizeSitePhotoUpload, initSitePhotoUpload } from "@/server/services/site/site-photos";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import type { ActionState } from "@/lib/action-state";

/** Saves the wizard; with intent=publish it also publishes. Either way the owner lands on the site overview. */
export async function saveSiteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await saveSiteSettings(ctx, formToObject(fd));
    if (fd.get("intent") === "publish") await publishSite(ctx, refreshSiteCache);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/settings/site");
  redirect("/settings/site");
}

export async function checkSlugAction(slug: string): Promise<SlugAvailability> {
  const ctx = await getActionContext();
  return checkSlugAvailability(ctx, String(slug).trim().toLowerCase().slice(0, 40));
}

export async function publishSiteAction(): Promise<void> {
  const ctx = await getActionContext();
  await publishSite(ctx, refreshSiteCache);
  revalidatePath("/settings/site");
}

export async function hideSiteAction(): Promise<void> {
  const ctx = await getActionContext();
  await hideSite(ctx, refreshSiteCache);
  revalidatePath("/settings/site");
}

export async function markRequestHandledAction(requestId: string): Promise<void> {
  const ctx = await getActionContext();
  await markSiteRequestHandled(ctx, requestId);
  revalidatePath("/settings/site");
}

// ── Photos: the browser uploads straight to private storage with a one-time signed token ──────────────

export type PhotoStepResult<T> = ({ ok: true } & T) | { ok: false; message: string };

function photoError(e: unknown): { ok: false; message: string } {
  const state = toActionError(e);
  if (state.status !== "error") return { ok: false, message: "Došlo je do greške." };
  return { ok: false, message: Object.values(state.fieldErrors ?? {})[0] ?? state.message };
}

export async function initSitePhotoAction(input: { kind: string; providerId?: string | null; mimeType: string; sizeBytes: number }): Promise<PhotoStepResult<{ photoId: string; storageKey: string; token: string }>> {
  try {
    const ctx = await getActionContext();
    const r = await initSitePhotoUpload(ctx, input, sitePhotoStorage);
    return { ok: true, photoId: r.photoId, storageKey: r.storageKey, token: r.token };
  } catch (e) {
    return photoError(e);
  }
}

export async function finalizeSitePhotoAction(photoId: string): Promise<PhotoStepResult<object>> {
  try {
    const ctx = await getActionContext();
    await finalizeSitePhotoUpload(ctx, photoId, sitePhotoStorage);
    await refreshSiteIfPublished(ctx, refreshSiteCache);
    revalidatePath("/settings/site");
    return { ok: true };
  } catch (e) {
    return photoError(e);
  }
}

export async function deleteSitePhotoAction(photoId: string): Promise<PhotoStepResult<object>> {
  try {
    const ctx = await getActionContext();
    await deleteSitePhoto(ctx, photoId, sitePhotoStorage);
    await refreshSiteIfPublished(ctx, refreshSiteCache);
    revalidatePath("/settings/site");
    return { ok: true };
  } catch (e) {
    return photoError(e);
  }
}

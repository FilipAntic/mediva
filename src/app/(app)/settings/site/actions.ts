"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { checkSlugAvailability, hideSite, markSiteRequestHandled, publishSite, saveSiteSettings, type SlugAvailability } from "@/server/services/site/site";
import { refreshSiteCache } from "@/server/site-links";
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

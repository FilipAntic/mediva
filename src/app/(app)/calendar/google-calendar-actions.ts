"use server";

import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { toActionError } from "@/server/action";
import { env } from "@/server/env";
import { createLiveGoogleCalendarDeps } from "@/server/google/live-deps";
import { syncConnectionAfterResponse } from "@/server/google/sync-after-response";
import { disconnectGoogleCalendar, retryGoogleCalendarSync } from "@/server/services/google-calendar";
import type { ActionState } from "@/lib/action-state";

export async function retryGoogleCalendarSyncAction(): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const connectionId = await retryGoogleCalendarSync(ctx, new Date());
    if (!connectionId) return { status: "error", message: "Najpre ponovo povežite Google Kalendar." };
    syncConnectionAfterResponse(ctx.tenantId, connectionId);
    revalidatePath("/calendar");
    return { status: "success", message: "Termini se šalju u Google Kalendar. Osvežite stranicu za nekoliko sekundi." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function disconnectGoogleCalendarAction(): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const config = env.googleCalendar;
    if (!config) return { status: "error", message: "Google Kalendar trenutno nije dostupan." };
    await disconnectGoogleCalendar(ctx, createLiveGoogleCalendarDeps(config));
    revalidatePath("/calendar");
    return { status: "success", message: "Veza sa Google Kalendarom je prekinuta, a kalendar Mediva je obrisan iz vašeg naloga." };
  } catch (e) {
    return toActionError(e);
  }
}

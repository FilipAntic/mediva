"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import {
  changeAppointmentStatus,
  createAppointment,
  findAvailableSlots,
  updateAppointment,
} from "@/server/services/scheduling/appointments";
import { syncAppointmentCalendarsAfterResponse } from "@/server/google/sync-after-response";
import { utcToZoned } from "@/lib/dates";
import type { ActionState } from "@/lib/action-state";

export async function createAppointmentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let target: string;
  try {
    const ctx = await getActionContext();
    const { appointment, outsideWorkingHours } = await createAppointment(ctx, formToObject(fd));
    syncAppointmentCalendarsAfterResponse(ctx.tenantId, appointment.id);
    const date = utcToZoned(appointment.startsAt, ctx.timezone).date;
    target = `/calendar?view=day&date=${date}&saved=1${outsideWorkingHours ? "&outside=1" : ""}`;
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/calendar");
  redirect(target);
}

export async function updateAppointmentAction(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const { outsideWorkingHours } = await updateAppointment(ctx, id, formToObject(fd));
    syncAppointmentCalendarsAfterResponse(ctx.tenantId, id);
    revalidatePath(`/appointments/${id}`);
    return {
      status: "success",
      message: outsideWorkingHours ? "Izmene su sačuvane. Napomena: termin je van radnog vremena." : "Izmene su sačuvane.",
    };
  } catch (e) {
    return toActionError(e);
  }
}

export async function changeStatusAction(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await changeAppointmentStatus(ctx, id, formToObject(fd));
    syncAppointmentCalendarsAfterResponse(ctx.tenantId, id);
    revalidatePath(`/appointments/${id}`);
    return { status: "success", message: "Status je promenjen." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function findSlotsAction(input: {
  date: string;
  providerId: string;
  resourceId?: string | null;
  locationId?: string | null;
  durationMin: number;
  excludeAppointmentId?: string;
}): Promise<{ ok: true; times: string[] } | { ok: false; message: string }> {
  try {
    const ctx = await getActionContext();
    const slots = await findAvailableSlots(ctx, {
      ...input,
      resourceId: input.resourceId || null,
      locationId: input.locationId || null,
      excludeAppointmentId: input.excludeAppointmentId || undefined,
    });
    return { ok: true, times: slots.map((s) => utcToZoned(s, ctx.timezone).time) };
  } catch (e) {
    const state = toActionError(e);
    return { ok: false, message: state.status === "error" ? state.message : "Greška." };
  }
}

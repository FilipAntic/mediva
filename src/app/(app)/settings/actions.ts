"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getActionContext } from "@/server/auth/session";
import { formToObject, toActionError } from "@/server/action";
import { updateClinicSettings, saveAppointmentType, saveProvider, saveResource } from "@/server/services/settings";
import { createRole, deleteRole, inviteStaff, resendStaffInvitation, setStaffStatus, updateRole, updateStaff } from "@/server/services/staff";
import { supabaseIdentityAdmin, supabaseInviteResender } from "@/server/auth/supabase-admin";
import { env } from "@/server/env";
import type { ActionState } from "@/lib/action-state";
import { saveProcedure } from "@/server/services/catalog";
import { setAiDictation } from "@/server/services/clinical/dictation";
import { updateFollowUpSettings } from "@/server/services/followup/tasks";
import { setClinicModules } from "@/server/services/platform";
import { saveLocation, setLocationActive, setPrimaryLocation } from "@/server/services/locations";

const DAYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

/** Working-hours fields (wh_<day>_open/start/end/start2/end2) → { "1": [{start,end}], ... } */
function parseWorkingHours(raw: Record<string, unknown>) {
  const out: Record<string, { start: string; end: string }[]> = {};
  for (const d of DAYS) {
    const open = raw[`wh_${d}_open`] === "on";
    const intervals: { start: string; end: string }[] = [];
    if (open) {
      intervals.push({ start: String(raw[`wh_${d}_start`] ?? ""), end: String(raw[`wh_${d}_end`] ?? "") });
      const s2 = String(raw[`wh_${d}_start2`] ?? "");
      const e2 = String(raw[`wh_${d}_end2`] ?? "");
      if (s2 || e2) intervals.push({ start: s2, end: e2 });
    }
    out[d] = intervals;
  }
  return out;
}

export async function updateClinicAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updateClinicSettings(ctx, formToObject(fd));
    revalidatePath("/", "layout");
    return { status: "success", message: "Podešavanja su sačuvana." };
  } catch (e) {
    return toActionError(e);
  }
}

// ── Locations ────────────────────────────────────────────────────────────────

export async function saveLocationAction(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const raw = formToObject(fd);
    await saveLocation(ctx, id, { ...raw, workingHours: parseWorkingHours(raw) });
    revalidatePath("/", "layout");
    return { status: "success", message: id ? "Lokacija je sačuvana." : "Lokacija je dodata." };
  } catch (e) {
    const state = toActionError(e);
    // Working-hours errors are nested; surface them as one message.
    if (state.status === "error" && state.fieldErrors?.workingHours) {
      return { ...state, message: "Radno vreme: kraj mora biti posle početka i vremena moraju biti ispravna." };
    }
    return state;
  }
}

export async function setLocationActiveAction(id: string, active: boolean, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await setLocationActive(ctx, id, active);
    revalidatePath("/", "layout");
    return { status: "success", message: active ? "Lokacija je ponovo aktivna." : "Lokacija je deaktivirana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setPrimaryLocationAction(id: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await setPrimaryLocation(ctx, id);
    revalidatePath("/", "layout");
    return { status: "success", message: "Glavna lokacija je promenjena." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function inviteStaffAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const { invitationSent } = await inviteStaff(ctx, formToObject(fd), supabaseIdentityAdmin, env.appUrl);
    revalidatePath("/settings/staff");
    return {
      status: "success",
      message: invitationSent
        ? "Pozivnica je poslata e-mailom. Zaposleni postaje aktivan kada postavi lozinku."
        : "Korisnik već ima Mediva nalog i sada ima pristup ovoj ordinaciji.",
    };
  } catch (e) {
    return toActionError(e);
  }
}

export async function updateStaffAction(membershipId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updateStaff(ctx, membershipId, formToObject(fd));
    revalidatePath("/settings/staff");
  } catch (e) {
    return toActionError(e);
  }
  redirect("/settings/staff?saved=1");
}

export async function resendStaffInviteAction(membershipId: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await resendStaffInvitation(ctx, membershipId, supabaseInviteResender, env.appUrl);
    revalidatePath(`/settings/staff/${membershipId}`);
    return { status: "success", message: "Nova pozivnica je poslata e-mailom." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setStaffStatusAction(membershipId: string, status: "active" | "disabled", _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await setStaffStatus(ctx, membershipId, status);
    revalidatePath("/settings/staff");
    return { status: "success", message: status === "active" ? "Nalog je aktiviran." : "Nalog je deaktiviran. Korisnik više nema pristup ordinaciji." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function saveRoleAction(roleId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const raw = formToObject(fd);
    const input = { ...raw, permissions: (raw.permissions as string[] | undefined) ?? [] };
    if (roleId) await updateRole(ctx, roleId, input);
    else await createRole(ctx, input);
    revalidatePath("/settings/roles");
  } catch (e) {
    return toActionError(e);
  }
  redirect("/settings/roles?saved=1");
}

export async function deleteRoleAction(roleId: string, _prev: ActionState): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await deleteRole(ctx, roleId);
  } catch (e) {
    return toActionError(e);
  }
  redirect("/settings/roles?deleted=1");
}

export async function saveScheduleItemAction(
  kind: "provider" | "resource" | "type",
  id: string | null,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const raw = formToObject(fd);
    if (kind === "provider") await saveProvider(ctx, id, raw);
    else if (kind === "resource") await saveResource(ctx, id, raw);
    else await saveAppointmentType(ctx, id, raw);
    revalidatePath("/settings/schedule");
    return { status: "success", message: "Sačuvano." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function saveProcedureAction(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await saveProcedure(ctx, id, formToObject(fd));
    revalidatePath("/settings/catalog");
    return { status: "success", message: "Sačuvano." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setAiDictationAction(enabled: boolean, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const raw = formToObject(fd);
    await setAiDictation(ctx, enabled, raw.confirm === "on");
    revalidatePath("/settings/clinic");
    return { status: "success", message: enabled ? "AI diktiranje je uključeno." : "AI diktiranje je isključeno." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function updateFollowUpSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    await updateFollowUpSettings(ctx, formToObject(fd));
    revalidatePath("/settings/clinic");
    return { status: "success", message: "Pravila praćenja su sačuvana." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function setClinicModulesAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await getActionContext();
    const { changed } = await setClinicModules(ctx, fd.getAll("modules[]").map(String));
    revalidatePath("/", "layout");
    return { status: "success", message: changed.length ? "Moduli su sačuvani." : "Nema promena." };
  } catch (e) {
    return toActionError(e);
  }
}

"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ACTIVE_LOCATION_COOKIE, getActionContext } from "@/server/auth/session";
import { resolveLocationId } from "@/server/services/locations";

/** Remember which office this browser works at (validated: active location of the current clinic). */
export async function switchLocationAction(fd: FormData): Promise<void> {
  const ctx = await getActionContext();
  const id = await resolveLocationId(ctx, String(fd.get("locationId") ?? ""));
  (await cookies()).set(ACTIVE_LOCATION_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}

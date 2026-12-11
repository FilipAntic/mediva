"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_LOCATION_COOKIE, ACTIVE_TENANT_COOKIE, getAuthUserId } from "@/server/auth/session";
import { endSupportSession } from "@/server/services/platform-support";

/** Leave support mode and go back to the clinic's page in the platform panel. */
export async function endSupportAction(tenantId: string): Promise<void> {
  const userId = await getAuthUserId();
  if (userId) await endSupportSession(userId);
  const jar = await cookies();
  jar.delete(ACTIVE_TENANT_COOKIE);
  jar.delete(ACTIVE_LOCATION_COOKIE);
  redirect(`/platform/tenants/${tenantId}`);
}

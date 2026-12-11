import { redirect } from "next/navigation";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { settingsTabsFor } from "./tabs";

export default async function SettingsIndex() {
  const ctx = await requireTenantContext();
  const first = settingsTabsFor(ctx.vertical).find((t) => can(ctx, t.permission));
  redirect(first?.href ?? "/");
}

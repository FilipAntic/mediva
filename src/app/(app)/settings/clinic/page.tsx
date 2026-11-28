import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getClinicSettings } from "@/server/services/settings";
import { NoPermission } from "@/components/ui/page";
import { ClinicForm } from "./clinic-form";
import { updateClinicAction } from "../actions";

export const metadata: Metadata = { title: "Podešavanja ordinacije" };

export default async function ClinicSettingsPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinic.settings.manage")) return <NoPermission />;
  const { tenant, settings } = await getClinicSettings(ctx);
  return <ClinicForm action={updateClinicAction} initial={{ ...settings, name: tenant.name }} />;
}

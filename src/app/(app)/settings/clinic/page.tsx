import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getClinicSettings } from "@/server/services/settings";
import { NoPermission } from "@/components/ui/page";
import { ClinicForm } from "./clinic-form";
import { setAiDictationAction, updateClinicAction, updateFollowUpSettingsAction } from "../actions";
import { FollowUpSettingsCard } from "./followup-settings-card";
import { AiDictationCard } from "./ai-dictation-card";
import { formatDateTime } from "@/lib/dates";
import { getClinicLogoPreview } from "@/server/services/site/site-photos";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import { LogoCard } from "./logo-card";

export const metadata: Metadata = { title: "Podešavanja ustanove" };

export default async function ClinicSettingsPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinic.settings.manage")) return <NoPermission />;
  const [{ tenant, settings }, logo] = await Promise.all([getClinicSettings(ctx), getClinicLogoPreview(ctx, sitePhotoStorage)]);
  const logoUse = ctx.vertical === "laboratory" ? "u meniju i na nalazima" : "u meniju, na planu terapije za pacijenta i na sajtu ordinacije";
  return (
    <div className="space-y-6">
      <ClinicForm
        action={updateClinicAction}
        isLaboratory={ctx.vertical === "laboratory"}
        initial={{
          name: tenant.name, timezone: settings.timezone, slotIntervalMin: settings.slotIntervalMin, allowDoubleBooking: settings.allowDoubleBooking,
          address: settings.address, phone: settings.phone, email: settings.email, taxId: settings.taxId, registrationNo: settings.registrationNo,
        }}
      />
      <LogoCard logo={logo} usedFor={logoUse} />
      {ctx.modules.has("followup") && <FollowUpSettingsCard action={updateFollowUpSettingsAction} recallIntervalMonths={settings.recallIntervalMonths} followUpLeadDays={settings.followUpLeadDays} />}
      {ctx.modules.has("ai_dictation") && <AiDictationCard
        enabled={settings.aiDictationEnabled}
        enabledAt={settings.aiDictationEnabledAt ? formatDateTime(settings.aiDictationEnabledAt, ctx.timezone) : null}
        enableAction={setAiDictationAction.bind(null, true)}
        disableAction={setAiDictationAction.bind(null, false)}
      />}
    </div>
  );
}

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

export const metadata: Metadata = { title: "Podešavanja ordinacije" };

export default async function ClinicSettingsPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinic.settings.manage")) return <NoPermission />;
  const { tenant, settings } = await getClinicSettings(ctx);
  return (
    <div className="space-y-6">
      <ClinicForm
        action={updateClinicAction}
        initial={{
          name: tenant.name, timezone: settings.timezone, slotIntervalMin: settings.slotIntervalMin, allowDoubleBooking: settings.allowDoubleBooking,
          address: settings.address, phone: settings.phone, email: settings.email, taxId: settings.taxId, registrationNo: settings.registrationNo,
          workingHours: settings.workingHours,
        }}
      />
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

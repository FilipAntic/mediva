import { ScreenFrame } from "./frame";
import {
  BalanceScreen, CalendarScreen, ClinicSiteScreen, ContactsScreen, DocumentsScreen, ExpensesScreen, FinanceScreen, FollowupScreen,
  GoogleCalendarScreen, GuideScreen, LocationsScreen,
  NoteScreen, OdontogramScreen, PatientScreen, PlanScreen, RolesScreen, SearchScreen, VoiceScreen,
} from "./screens";
import { LabAntibiogramScreen, LabBookScreen, LabProtocolScreen, LabResultScreen } from "./lab-screens";
import { getTranslations } from "next-intl/server";

export type ScreenKey =
  | "calendar" | "patient" | "odontogram" | "plan" | "followup" | "finance" | "voice" | "roles" | "locations"
  | "documents" | "contacts" | "balance" | "expenses" | "search" | "note" | "calendarCompact" | "odontogramCompact" | "followupCompact" | "voiceCompact"
  | "googleCalendar" | "clinicSite" | "guide"
  | "labProtocol" | "labAntibiogram" | "labResult" | "labBook";

const ACTIVE: Partial<Record<ScreenKey, "dashboard" | "calendar" | "patients" | "followup" | "business">> = {
  calendar: "calendar", patient: "patients", odontogram: "patients", plan: "patients", followup: "followup", finance: "business", voice: "patients",
};

export function ScreenBody({ k }: { k: ScreenKey }) {
  switch (k) {
    case "calendar": return <CalendarScreen />;
    case "calendarCompact": return <CalendarScreen hours={3} compact />;
    case "patient": return <PatientScreen />;
    case "odontogram": return <OdontogramScreen />;
    case "odontogramCompact": return <OdontogramScreen withDetail={false} />;
    case "plan": return <PlanScreen />;
    case "followup": return <FollowupScreen />;
    case "followupCompact": return <FollowupScreen withHistory={false} />;
    case "finance": return <FinanceScreen />;
    case "voice": return <VoiceScreen />;
    case "voiceCompact": return <VoiceScreen compact />;
    case "roles": return <RolesScreen />;
    case "locations": return <LocationsScreen />;
    case "documents": return <DocumentsScreen />;
    case "contacts": return <ContactsScreen />;
    case "balance": return <BalanceScreen />;
    case "expenses": return <ExpensesScreen />;
    case "search": return <SearchScreen />;
    case "note": return <NoteScreen />;
    case "googleCalendar": return <GoogleCalendarScreen />;
    case "clinicSite": return <ClinicSiteScreen />;
    case "guide": return <GuideScreen />;
    case "labProtocol": return <LabProtocolScreen />;
    case "labAntibiogram": return <LabAntibiogramScreen />;
    case "labResult": return <LabResultScreen />;
    case "labBook": return <LabBookScreen />;
  }
}

/**
 * A product screen in its window, exposed to assistive tech as one labelled image (the visible text is decorative
 * detail; the label says what the screen shows).
 */
export async function ProductScreen({ k, label, sidebar = true, className }: { k: ScreenKey; label: string; sidebar?: boolean; className?: string }) {
  const t = await getTranslations("screens");
  const base = k.replace(/Compact$/, "") as keyof typeof TITLES;
  return (
    <div role="img" aria-label={label} className={className}>
      <ScreenFrame title={t(`window.${TITLES[base]}`)} badge={t("fictional")} sidebar={sidebar} active={ACTIVE[k]}>
        <ScreenBody k={k} />
      </ScreenFrame>
    </div>
  );
}

const TITLES = {
  calendar: "calendar", patient: "patient", odontogram: "odontogram", plan: "plan", followup: "followup", finance: "finance", voice: "voice",
  roles: "roles", locations: "locations", documents: "documents", contacts: "followup", balance: "balance", expenses: "expenses", search: "patients", note: "note",
  googleCalendar: "calendar", clinicSite: "clinicSite", guide: "calendar",
  labProtocol: "labProtocol", labAntibiogram: "labAntibiogram", labResult: "labResult", labBook: "labBook",
} as const;

/** Small cropped visual for feature cards (same screens, no window chrome). */
export function MiniScreen({ k, label }: { k: ScreenKey; label: string }) {
  return (
    <div role="img" aria-label={label} className="pointer-events-none relative h-40 overflow-hidden rounded-lg border border-line bg-white select-none">
      <div aria-hidden className="origin-top-left scale-[0.82] [width:122%]"><ScreenBody k={k} /></div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent" />
    </div>
  );
}

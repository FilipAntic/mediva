import { CalendarCheck2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatDateTime } from "@/lib/dates";
import type { GoogleConnectOutcome } from "@/server/google/connect-state";
import { CONNECTION_ERRORS, type ConnectionErrorCode } from "@/server/google/sync-plan";
import type { GoogleCalendarStatus } from "@/server/services/google-calendar";
import type { ActionState } from "@/lib/action-state";
import { DisconnectGoogleButton, RetryGoogleSyncButton } from "./google-calendar-buttons";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
type ConnectedStatus = Extract<GoogleCalendarStatus, { kind: "connected" }>;
type CardActions = { retryAction: Action; disconnectAction: Action };

/** A real navigation (not a client-side Link): the route redirects to Google. */
const CONNECT_URL = "/api/google/connect";

const RECONNECT_REASONS: Record<ConnectionErrorCode, string> = {
  [CONNECTION_ERRORS.authRevoked]: "Google je opozvao pristup (ili je istekao).",
  [CONNECTION_ERRORS.calendarMissing]: "Kalendar „Mediva“ je obrisan iz vašeg Google naloga.",
  [CONNECTION_ERRORS.tokenUnreadable]: "Sačuvani pristup više nije važeći.",
};

const OUTCOME_MESSAGES: Record<GoogleConnectOutcome, { tone: "success" | "warning" | "error"; text: string }> = {
  connected: { tone: "success", text: "Google Kalendar je povezan. Vaši termini za narednih 90 dana se upravo šalju." },
  denied: { tone: "warning", text: "Povezivanje je otkazano na Google stranici." },
  scope_missing: { tone: "warning", text: "Dozvolite Medivi pristup kalendaru da bi se termini prikazivali u Google Kalendaru." },
  invalid: { tone: "error", text: "Povezivanje nije uspelo (sigurnosna provera). Pokušajte ponovo." },
  forbidden: { tone: "error", text: "Google Kalendar mogu da povežu samo doktori sa svojim terminima." },
  failed: { tone: "error", text: "Povezivanje sa Google-om nije uspelo. Pokušajte ponovo za nekoliko minuta." },
  unavailable: { tone: "error", text: "Google Kalendar trenutno nije dostupan." },
};

export function isGoogleConnectOutcome(value: string | undefined): value is GoogleConnectOutcome {
  return value !== undefined && value in OUTCOME_MESSAGES;
}

/** Result of the connect flow, shown at the top of the calendar after Google's redirect. */
export function GoogleConnectResult({ outcome }: { outcome: GoogleConnectOutcome }) {
  const { tone, text } = OUTCOME_MESSAGES[outcome];
  return <Alert tone={tone} className="mb-4">{text}</Alert>;
}

function ConnectLink({ label }: { label: string }) {
  return <a href={CONNECT_URL} className={buttonVariants({ size: "sm" })}>{label}</a>;
}

/** The doctor's own Google Calendar connection, below the calendar. */
export function GoogleCalendarCard({ status, timeZone, actions }: { status: GoogleCalendarStatus; timeZone: string; actions: CardActions }) {
  return (
    <Card className="mt-6">
      <CardHeader
        title={<span className="flex items-center gap-2"><CalendarCheck2 className="size-4 text-teal-700" aria-hidden />Google Kalendar</span>}
        description={status.kind === "connected" ? `Povezano kao ${status.googleAccountEmail}` : "Vaši termini u Google Kalendaru na telefonu, automatski."}
        actions={status.kind === "not_connected" && <ConnectLink label="Poveži Google Kalendar" />}
      />
      {status.kind === "connected" && <ConnectionDetails status={status} timeZone={timeZone} actions={actions} />}
    </Card>
  );
}

function ConnectionDetails({ status, timeZone, actions }: { status: ConnectedStatus; timeZone: string; actions: CardActions }) {
  const needsReconnect = status.status === "reconnect_required";
  const reconnectReason = needsReconnect ? RECONNECT_REASONS[status.lastError as ConnectionErrorCode] ?? "Veza više ne radi." : null;
  return (
    <CardBody className="space-y-3 text-sm text-slate-700">
      {reconnectReason ? (
        <Alert tone="warning" title="Potrebno je ponovo povezati Google Kalendar">
          {reconnectReason} Izmene termina čekaju i biće poslate čim se ponovo povežete.
          <div className="mt-2"><ConnectLink label="Ponovo poveži" /></div>
        </Alert>
      ) : (
        <p>
          Termini se šalju automatski u kalendar „Mediva“.
          {status.lastSyncedAt && <> Poslednje slanje: {formatDateTime(status.lastSyncedAt, timeZone)}.</>}
        </p>
      )}
      {status.pendingCount > 0 && <PendingInfo status={status} retryAction={needsReconnect ? null : actions.retryAction} />}
      <DisconnectGoogleButton action={actions.disconnectAction} />
    </CardBody>
  );
}

/** Serbian: 1, 21, 31 … termin; otherwise termina (11 is termina). */
function appointmentsWord(count: number): string {
  return count % 10 === 1 && count % 100 !== 11 ? "termin" : "termina";
}

function PendingInfo({ status, retryAction }: { status: ConnectedStatus; retryAction: Action | null }) {
  return (
    <div className="space-y-2">
      <p>
        Čeka slanje: {status.pendingCount} {appointmentsWord(status.pendingCount)}
        {status.failedCount > 0 && <> (neuspešno do sada: {status.failedCount})</>}.
      </p>
      {status.failedCount > 0 && status.lastError && <p className="text-xs text-slate-500">Poslednja greška: {status.lastError}</p>}
      {retryAction && <RetryGoogleSyncButton action={retryAction} />}
    </div>
  );
}

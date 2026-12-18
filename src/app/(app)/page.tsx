import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, Clock, Info, UserPlus } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getDashboard } from "@/server/services/dashboard";
import { getOnboardingChecklist } from "@/server/services/subscription";
import { ONBOARDING_CHECKLIST_KEY } from "@/server/services/guide";
import { getMemberNews } from "@/server/services/news";
import { getDashboardTip } from "@/server/services/tips";
import { isGoogleCalendarAvailable } from "@/server/google/availability";
import { idleState } from "@/lib/action-state";
import { isTourPending } from "@/server/services/tours";
import { WELCOME_TOUR } from "@/lib/guide/tours";
import { TourOverlay } from "@/components/guide/tour-overlay";
import { NewsCard } from "@/components/guide/news-card";
import { TipCard } from "@/components/guide/tip-card";
import { OnboardingChecklist } from "@/components/plan/onboarding-checklist";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/scheduling/status-badge";
import { formatIsoDate, formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { redirect } from "next/navigation";
import { closeTipAction, followTipAction, markGuideItemSeenAction } from "./guide-actions";

export const metadata: Metadata = { title: "Početna" };

export default async function DashboardPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireTenantContext();
  // A laboratory starts on its own overview (Biohem's dashboard); the dental dashboard (appointments) does not apply.
  if (ctx.vertical === "laboratory") redirect("/lab/overview");
  const [{ today, metrics, todayAppointments }, checklist, news, isWelcomeTourPending, sp] = await Promise.all([getDashboard(ctx), getOnboardingChecklist(ctx), getMemberNews(ctx), isTourPending(ctx, WELCOME_TOUR), props.searchParams]);
  // One thing at a time: the welcome tour (which explains the onboarding list), then important news, then a tip.
  const isGettingStarted = isWelcomeTourPending || checklist !== null;
  const highlight = isGettingStarted ? null : news.highlight;
  const tip = isGettingStarted || highlight ? null : await getDashboardTip(ctx, { isGoogleCalendarAvailable: isGoogleCalendarAvailable(), now: new Date() });
  const firstName = ctx.userName.split(" ")[0];

  return (
    <>
      <PageHeader
        title={`Dobro došli, ${firstName}`}
        description={formatIsoDate(today, "long")}
        actions={
          <>
            {can(ctx, "patients.write") && (
              <LinkButton href="/patients/new" variant="secondary"><UserPlus aria-hidden />Novi pacijent</LinkButton>
            )}
            {can(ctx, "appointments.write") && (
              <LinkButton href="/appointments/new" data-tour="new-appointment"><CalendarPlus aria-hidden />Novi termin</LinkButton>
            )}
          </>
        }
      />
      {isWelcomeTourPending && <TourOverlay steps={WELCOME_TOUR.steps} endAction={markGuideItemSeenAction.bind(null, WELCOME_TOUR.key, idleState)} />}
      {checklist && <OnboardingChecklist steps={checklist} welcomeTitle={sp.welcome === "1" ? "Ordinacija je spremna. Sledeći koraci:" : null} hideAction={markGuideItemSeenAction.bind(null, ONBOARDING_CHECKLIST_KEY)} />}

      {highlight && <NewsCard item={highlight} hideAction={markGuideItemSeenAction.bind(null, highlight.key)} />}
      {tip && (
        <TipCard
          key={tip.key}
          title={tip.title}
          body={tip.body}
          markShownAction={tip.isFirstShow ? markGuideItemSeenAction.bind(null, tip.key, idleState) : null}
          followAction={followTipAction.bind(null, tip.key)}
          closeAction={closeTipAction.bind(null, tip.key)}
        />
      )}

      {metrics.length > 0 && (
        <section aria-label="Pokazatelji" className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
          {metrics.map((m) => (
            <Card key={m.key} className="p-4">
              <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
                {m.label}
                <span title={`${m.definition} Period: ${m.period}.`} className="cursor-help text-slate-400">
                  <Info className="size-3.5" aria-hidden />
                  <span className="sr-only">{m.definition}</span>
                </span>
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{m.value}</p>
              <p className="mt-0.5 text-xs text-slate-400">{m.period}</p>
            </Card>
          ))}
        </section>
      )}

      {can(ctx, "appointments.read") && (
        <Card>
          <CardHeader
            title="Današnji termini"
            description={`${todayAppointments.length} ${todayAppointments.length === 1 ? "termin" : "termina"} u kalendaru`}
            actions={<LinkButton href={`/calendar?view=day&date=${today}`} variant="secondary" size="sm">Otvori kalendar</LinkButton>}
          />
          {todayAppointments.length === 0 ? (
            <EmptyState
              icon={<Clock />}
              title="Nema termina za danas"
              description="Kada zakažete termin za danas, pojaviće se ovde."
              action={can(ctx, "appointments.write") ? <LinkButton href={`/appointments/new?date=${today}`} size="sm">Zakaži termin</LinkButton> : undefined}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {todayAppointments.map((a) => {
                const inactive = a.status === "cancelled" || a.status === "no_show";
                return (
                  <li key={a.id}>
                    <Link href={`/appointments/${a.id}`} className={cn("flex items-center gap-4 px-5 py-3 hover:bg-slate-50", inactive && "opacity-60")}>
                      <span className="w-24 shrink-0 text-sm font-medium tabular-nums text-slate-900">
                        {formatTime(a.startsAt, ctx.timezone)}–{formatTime(a.endsAt, ctx.timezone)}
                      </span>
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: a.provider.color }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-sm font-medium text-slate-900", inactive && "line-through")}>
                          {a.patient.firstName} {a.patient.lastName}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {[a.appointmentType?.name, a.provider.displayName, a.resource?.name].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <StatusBadge status={a.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {!can(ctx, "appointments.read") && !can(ctx, "patients.read") && (
        <Card><CardBody><p className="text-sm text-slate-600">Vaša uloga trenutno nema pristup kalendaru ni pacijentima.</p></CardBody></Card>
      )}
    </>
  );
}

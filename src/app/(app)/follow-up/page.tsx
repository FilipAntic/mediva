import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { countOpenTasks, listTasks } from "@/server/services/followup/tasks";
import { ensureFollowUpsFresh } from "@/server/services/followup/engine";
import { sp } from "@/server/page-helpers";
import { Card } from "@/components/ui/card";
import { EmptyState, NoPermission, PageHeader } from "@/components/ui/page";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { t } from "@/i18n";
import { formatDate, formatDateTime, todayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { RefreshButton } from "./widgets";
import { refreshAction } from "./actions";
import { UpgradePrompt } from "@/components/plan/upgrade-prompt";

export const metadata: Metadata = { title: "Praćenje pacijenata" };

const VIEWS = [
  { key: "open", label: "Otvoreni" },
  { key: "mine", label: "Moji" },
  { key: "unassigned", label: "Nedodeljeni" },
  { key: "overdue", label: "Kasne" },
  { key: "closed", label: "Zatvoreni" },
] as const;

const PRIORITY_TONE: Record<string, BadgeTone> = { high: "red", normal: "blue", low: "neutral" };
const PRIORITY_LABEL: Record<string, string> = { high: "Visok", normal: "Normalan", low: "Nizak" };
const STATUS_TONE: Record<string, BadgeTone> = { pending: "amber", assigned: "violet", contacted: "teal", rescheduled: "green", completed: "green", dismissed: "neutral" };

export default async function FollowUpPage({ searchParams }: PageProps<"/follow-up">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "followup.read")) return <NoPermission />;
  await ensureFollowUpsFresh(ctx.tenantId);
  const params = await searchParams;
  const view = (VIEWS.find((v) => v.key === sp(params.view))?.key ?? "open") as (typeof VIEWS)[number]["key"];
  const [tasks, counts] = await Promise.all([listTasks(ctx, { view }), countOpenTasks(ctx)]);
  const today = todayIn(ctx.timezone);
  const countFor: Partial<Record<string, number>> = { open: counts.open, mine: counts.mine, overdue: counts.overdue };

  return (
    <>
      <PageHeader
        title="Praćenje pacijenata"
        description="Propušteni i otkazani termini, kontrole, nezavršeni planovi, redovni pregledi i dugovanja — koga treba kontaktirati."
        actions={ctx.lockedModules.has("followup") ? undefined : <RefreshButton action={refreshAction} />}
      />
      {ctx.lockedModules.has("followup") && <UpgradePrompt trigger="followup" plan={ctx.plan} dismissible={false} className="mb-6" />}
      <nav aria-label="Prikaz" className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={`/follow-up?view=${v.key}`}
            aria-current={v.key === view ? "page" : undefined}
            className={cn("-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium", v.key === view ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800")}
          >
            {v.label}
            {countFor[v.key] ? <span className={cn("rounded-full px-1.5 text-xs", v.key === "overdue" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600")}>{countFor[v.key]}</span> : null}
          </Link>
        ))}
      </nav>

      <Card className="overflow-hidden">
        {tasks.length === 0 ? (
          <EmptyState icon={<ListChecks />} title={view === "closed" ? "Nema zatvorenih zadataka" : "Nema zadataka"} description={view === "closed" ? undefined : ctx.lockedModules.has("followup") ? "Automatska provera nije uključena u vaš paket." : "Sve je pod kontrolom. Sistem svakodnevno proverava termine, kontrole, planove i dugovanja."} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {tasks.map((task) => {
              const due = task.dueDate.toISOString().slice(0, 10);
              const overdue = view !== "closed" && due < today;
              const last = task.contacts[0];
              return (
                <li key={task.id} className="group relative flex flex-wrap items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <Badge tone={PRIORITY_TONE[task.priority]} className="w-20 justify-center">{PRIORITY_LABEL[task.priority]}</Badge>
                  <div className="min-w-0 flex-1">
                    <Link href={`/follow-up/${task.id}`} className="font-medium text-slate-900 after:absolute after:inset-0 after:content-[''] group-hover:text-teal-700">
                      {task.patient.lastName} {task.patient.firstName}
                    </Link>
                    <span className="ml-2 text-xs text-slate-500">{t.followUpKind[task.kind]}</span>
                    <p className="truncate text-sm text-slate-600">{task.reason}</p>
                    {last && <p className="text-xs text-slate-500">Poslednji kontakt: {t.contactOutcome[last.outcome]} · {formatDateTime(last.contactedAt, ctx.timezone)}</p>}
                  </div>
                  <span className="text-sm tabular-nums text-slate-600">{task.patient.phone ?? "—"}</span>
                  <span className={cn("w-28 text-right text-sm tabular-nums", overdue ? "font-medium text-red-700" : "text-slate-600")}>
                    {view === "closed" && task.resolvedAt ? formatDate(task.resolvedAt, ctx.timezone) : formatDate(task.dueDate, "UTC")}
                  </span>
                  <span className="w-32 truncate text-right text-xs text-slate-500">{task.assignedTo?.user.fullName ?? "nedodeljeno"}</span>
                  <Badge tone={STATUS_TONE[task.status]}>{t.followUpStatus[task.status]}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {can(ctx, "followup.manage") && (
        <p className="mt-3 text-xs text-slate-500">Ručni zadatak dodajete iz kartona pacijenta (kartica „Pregled”).</p>
      )}
    </>
  );
}

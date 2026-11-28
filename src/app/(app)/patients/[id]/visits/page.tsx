import type { Metadata } from "next";
import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listVisits } from "@/server/services/clinical/visits";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { Card } from "@/components/ui/card";
import { EmptyState, NoPermission } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { t } from "@/i18n";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Posete" };

export default async function VisitsPage({ params }: PageProps<"/patients/[id]/visits">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinical.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const visits = await loadOrNotFound(listVisits(ctx, id));
  return (
    <Card className="overflow-hidden">
      {visits.length === 0 ? (
        <EmptyState icon={<Stethoscope />} title="Još nema poseta" description="Posetu otvarate dugmetom „Nova poseta” ili iz termina u kalendaru." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {visits.map((v) => {
            const drafts = v.notes.filter((n) => n.status === "draft").length;
            return (
              <li key={v.id}>
                <Link href={`/patients/${id}/visits/${v.id}`} className="flex flex-wrap items-center gap-4 px-5 py-3 hover:bg-slate-50">
                  <span className="w-40 shrink-0 text-sm font-medium tabular-nums">{formatDateTime(v.startedAt, ctx.timezone)}</span>
                  <span className="min-w-0 flex-1 text-sm text-slate-600">
                    <span className="block">{v.provider.displayName}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {v.treatments.length ? v.treatments.map((t) => (t.toothNumber ? `${t.toothNumber}: ${t.description}` : t.description)).join(", ") : "Bez evidentiranih usluga"}
                    </span>
                  </span>
                  {drafts > 0 && <Badge tone="amber">{drafts} nepotpisana beleška</Badge>}
                  <Badge tone={v.status === "open" ? "teal" : "neutral"}>{t.visitStatus[v.status]}</Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

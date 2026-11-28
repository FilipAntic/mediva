import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getChart } from "@/server/services/clinical/chart";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { prisma } from "@/server/db/client";
import { NoPermission } from "@/components/ui/page";
import { Odontogram } from "@/components/dental/odontogram";
import { isPrimary } from "@/lib/dental";
import { addEntryAction, entryStatusAction } from "./actions";

export const metadata: Metadata = { title: "Zubni status" };

export default async function ChartPage({ params }: PageProps<"/patients/[id]/chart">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinical.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const chart = await loadOrNotFound(getChart(ctx, id));
  const authors = await prisma.user.findMany({
    where: { id: { in: [...new Set(chart.entries.map((e) => e.recordedById))] } },
    select: { id: true, fullName: true },
  });
  const name = new Map(authors.map((a) => [a.id, a.fullName]));
  const canWrite = can(ctx, "clinical.write");
  const usesPrimary = [...chart.entries.map((e) => e.toothNumber), ...chart.planItems.map((p) => p.toothNumber!)].some((t) => isPrimary(t));

  return (
    <Odontogram
      defaultDentition={usesPrimary ? "mixed" : "permanent"}
      canWrite={canWrite}
      addAction={addEntryAction.bind(null, id)}
      statusActions={canWrite ? Object.fromEntries(chart.entries.filter((e) => e.status === "active").map((e) => [e.id, entryStatusAction.bind(null, id, e.id)])) : {}}
      entries={chart.entries.map((e) => ({
        id: e.id, toothNumber: e.toothNumber, surfaces: e.surfaces, category: e.category, finding: e.finding, note: e.note,
        status: e.status, statusReason: e.statusReason, recordedAt: e.recordedAt.toISOString(), recordedBy: name.get(e.recordedById) ?? "—",
      }))}
      planItems={chart.planItems.map((p) => ({
        id: p.id, toothNumber: p.toothNumber!, surfaces: p.surfaces, description: p.description, status: p.status, planTitle: p.plan.title,
      }))}
      treatments={chart.treatments.map((t) => ({
        id: t.id, toothNumber: t.toothNumber!, surfaces: t.surfaces, description: t.description, performedAt: t.performedAt.toISOString(),
      }))}
    />
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listDocuments } from "@/server/services/documents";
import { loadOrNotFound, sp, uuidParam } from "@/server/page-helpers";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, NoPermission } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { StatusButtons } from "../plans/plan-widgets";
import { t } from "@/i18n";
import { formatDate } from "@/lib/dates";
import { UploadForm } from "./upload-form";
import { archiveDocumentAction } from "./actions";

export const metadata: Metadata = { title: "Dokumenti" };

const size = (b: number | null) => (b == null ? "" : b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

export default async function DocumentsPage({ params, searchParams }: PageProps<"/patients/[id]/documents">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "documents.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const showArchived = sp((await searchParams).archived) === "1";
  const docs = await loadOrNotFound(listDocuments(ctx, id, showArchived));
  const canWrite = can(ctx, "documents.write");

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Card className="overflow-hidden xl:col-span-2">
        <CardHeader
          title="Dokumenti i snimci"
          description="Privatno skladište; svaki pristup se beleži u dnevniku."
          actions={<Link href={`?archived=${showArchived ? "0" : "1"}`} className="text-sm text-teal-700 hover:underline">{showArchived ? "Sakrij arhivirane" : "Prikaži arhivirane"}</Link>}
        />
        {docs.length === 0 ? (
          <EmptyState icon={<FileText />} title="Nema dokumenata" description="Otpremite rendgen snimke, fotografije, saglasnosti ili izveštaje." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <FileText className="size-5 shrink-0 text-slate-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{d.title}</p>
                  <p className="text-xs text-slate-500">
                    {[t.documentKind[d.kind], d.takenAt ? formatDate(d.takenAt, "UTC") : formatDate(d.createdAt, ctx.timezone), d.toothNumbers.length ? `zubi ${d.toothNumbers.join(", ")}` : null, size(d.sizeBytes)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {d.status === "archived" && <Badge>Arhiviran</Badge>}
                <a href={`/api/documents/${d.id}`} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-teal-700 hover:underline">Otvori</a>
                <a href={`/api/documents/${d.id}?download=1`} className="text-sm text-slate-600 hover:underline">Preuzmi</a>
                {canWrite && d.status === "ready" && (
                  <StatusButtons options={[{ label: "Arhiviraj", action: archiveDocumentAction.bind(null, id, d.id) }]} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="space-y-6">
        {canWrite && (
          <Card className="h-fit">
            <CardHeader title="Otpremi dokument" />
            <CardBody><UploadForm patientId={id} /></CardBody>
          </Card>
        )}
        {ctx.vertical === "dental" && (
          <p className="text-sm text-slate-600">
            Treba vam prazna saglasnost ili upitnik? <Link href="/forms" className="font-medium text-teal-700 hover:underline">Otvorite obrasce za štampu</Link>
          </p>
        )}
      </div>
    </div>
  );
}

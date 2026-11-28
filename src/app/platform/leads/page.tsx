import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { requirePlatformAdmin } from "@/server/auth/session";
import { listLeads } from "@/server/services/leads";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { formatDateTime } from "@/lib/dates";
import { setLeadStatusAction } from "../actions";
import { LeadStatusForm } from "./status-form";

export const metadata: Metadata = { title: "Zahtevi sa sajta" };

const KIND: Record<string, string> = { demo_request: "Demo", early_access: "Rani pristup", contact: "Kontakt" };
const COUNTRY: Record<string, string> = { RS: "Srbija", BA: "BiH", ME: "Crna Gora", HR: "Hrvatska", MK: "S. Makedonija", SI: "Slovenija", other: "Druga država" };
const TYPE: Record<string, string> = { dental: "Stomatološka", general: "Opšta", specialist: "Specijalistička", physio: "Fizikalna", lab: "Laboratorija", other: "Drugo" };

export default async function LeadsPage(props: PageProps<"/platform/leads">) {
  const p = await requirePlatformAdmin();
  const { status } = await props.searchParams;
  const filter = status === "new" || status === "contacted" || status === "closed" ? status : undefined;
  const leads = await listLeads(p, filter);
  const tabs = [["", "Svi"], ["new", "Novi"], ["contacted", "Kontaktirani"], ["closed", "Zatvoreni"]] as const;
  return (
    <div>
      <Link href="/platform" className="text-sm text-slate-500 hover:text-slate-900">← Ordinacije</Link>
      <PageHeader title="Zahtevi sa sajta" description="Demo, rani pristup i kontakt sa javnog sajta. Bez podataka o pacijentima." />
      <nav className="mb-4 flex gap-2 text-sm">
        {tabs.map(([k, l]) => (
          <Link key={k} href={k ? `/platform/leads?status=${k}` : "/platform/leads"} className={`rounded-full px-3 py-1 ${(filter ?? "") === k ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{l}</Link>
        ))}
      </nav>
      <Card>
        {leads.length === 0 ? <EmptyState icon={<Inbox />} title="Nema zahteva" description="Zahtevi sa sajta pojavljuju se ovde." /> : (
          <ul className="divide-y divide-slate-100">
            {leads.map((l) => (
              <li key={l.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_16rem]">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <Badge tone={l.kind === "demo_request" ? "teal" : l.kind === "early_access" ? "violet" : "neutral"}>{KIND[l.kind]}</Badge>
                    <span className="font-medium text-slate-900">{l.name}</span>
                    <a href={`mailto:${l.email}`} className="text-sm text-teal-700 underline">{l.email}</a>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{[l.clinicName, l.clinicType && TYPE[l.clinicType], l.country && (COUNTRY[l.country] ?? l.country), l.locale.toUpperCase()].filter(Boolean).join(" · ")}</p>
                  {l.message && <p className="mt-2 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{l.message}</p>}
                  <p className="mt-1 text-xs text-slate-500">{formatDateTime(l.createdAt, "Europe/Belgrade")} · saglasnost {l.consentVersion}{l.sourcePath ? ` · ${l.sourcePath}` : ""}</p>
                </div>
                <LeadStatusForm action={setLeadStatusAction.bind(null, l.id)} status={l.status} note={l.note ?? ""} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

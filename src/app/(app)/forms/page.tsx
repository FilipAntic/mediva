import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download, FileText, Printer } from "lucide-react";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page";
import { formTemplateLinks } from "@/lib/form-templates";
import { requireTenantContext } from "@/server/auth/session";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Obrasci" };

/** Blank forms without patient data, so every member of a dental clinic may open them. */
export default async function FormsPage() {
  const ctx = await requireTenantContext();
  if (ctx.vertical !== "dental") notFound();
  const forms = formTemplateLinks(env.websiteUrl);
  return (
    <div className="max-w-4xl">
      <PageHeader title="Obrasci" description="Prazni obrasci za štampu. „Odštampaj“ otvara PDF u novoj kartici, a Word verziju možete da prilagodite i dodate svoj logo." />
      <Card className="overflow-hidden">
        <ul className="divide-y divide-slate-100">
          {forms.map((form) => (
            <li key={form.file} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <FileText className="size-5 shrink-0 text-slate-400" aria-hidden />
              <div className="min-w-48 flex-1">
                <p className="text-sm font-medium text-slate-900">{form.title}</p>
                <p className="text-xs text-slate-500">{form.description}</p>
              </div>
              <div className="flex gap-2">
                <LinkButton href={form.pdfUrl} target="_blank" rel="noopener noreferrer" size="sm" aria-label={`Odštampaj: ${form.title}`}><Printer aria-hidden />Odštampaj</LinkButton>
                <LinkButton href={form.wordUrl} variant="secondary" size="sm" aria-label={`Preuzmi Word: ${form.title}`}><Download aria-hidden />Word</LinkButton>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <p className="mt-4 text-sm text-slate-500">Obrasci su polazna osnova i ne zamenjuju pravni ni stručni savet. Potpisanu saglasnost skenirajte i dodajte u Dokumente pacijenta.</p>
    </div>
  );
}

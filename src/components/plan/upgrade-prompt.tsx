"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import { trackUpgradePromptAction } from "@/app/(app)/settings/plan/actions";

/**
 * Contextual, closable prompt shown when a plan limit or a feature outside the plan is hit.
 * Explains the limitation and the benefit; never blocks unrelated work. Existing data is always kept.
 */
export type UpgradeTrigger =
  | "patients" | "users" | "locations" | "storageMb" | "aiMinutesPerMonth"
  | "finance" | "followup" | "business" | "ai_dictation" | "documents" | "clinical" | "website";

type Copy = { title: string; body: string; cta: string; note?: string };

function copyFor(trigger: UpgradeTrigger, plan: string | undefined): Copy {
  const onPro = plan === "pro";
  switch (trigger) {
    case "patients":
      return {
        title: "Dostigli ste ograničenje broja pacijenata u Free paketu.",
        body: "Pređite na Pro kako biste nastavili da dodajete pacijente i vodite kompletnu evidenciju ordinacije.",
        note: "Postojeći pacijenti i njihovi kartoni ostaju dostupni. Mesto oslobađa i arhiviranje pacijenata koji više ne dolaze.",
        cta: "Pogledajte Pro paket",
      };
    case "users":
      return onPro
        ? { title: "Dostigli ste broj članova tima u Pro paketu.", body: "Business paket je namenjen većim timovima. Javite nam se i dogovorićemo uslove.", cta: "Pogledajte pakete" }
        : { title: "Želite da uključite još članova tima?", body: "Pro paket omogućava saradnju više zaposlenih uz kontrolu korisničkih uloga.", cta: "Pređite na Pro" };
    case "locations":
      return { title: "Više lokacija je deo Business paketa.", body: "Free i Pro uključuju jednu lokaciju. Ako ordinacija radi na više adresa, javite nam se.", cta: "Pogledajte pakete" };
    case "storageMb":
      return {
        title: "Prostor za dokumente je popunjen.",
        body: onPro ? "Za više prostora pogledajte Business paket." : "Pro paket uključuje znatno više prostora za snimke i dokumente.",
        note: "Svi postojeći dokumenti ostaju dostupni.",
        cta: "Pogledajte pakete",
      };
    case "aiMinutesPerMonth":
      return { title: "Iskoristili ste AI diktiranje za ovaj mesec.", body: "Beleške i dalje možete da pišete ručno. Mesečni iznos se obnavlja prvog dana u mesecu.", cta: "Pogledajte pakete" };
    case "ai_dictation":
      return {
        title: "Uštedite vreme uz AI diktiranje.",
        body: "Pretvorite izgovorene beleške u strukturisanu kliničku dokumentaciju uz pregled i potvrdu stomatologa.",
        cta: "Saznajte više o Pro paketu",
      };
    case "business":
      return {
        title: "Upoznajte poslovanje svoje ordinacije kroz detaljnije izveštaje.",
        body: "Prihodi, potraživanja, troškovi i izvoz za knjigovođu deo su Pro paketa.",
        note: "Ranije uneti troškovi ostaju vidljivi.",
        cta: "Pogledajte Pro paket",
      };
    case "finance":
      return {
        title: "Vodite naplatu i saldo pacijenata u MEDORA-i.",
        body: "Usluge, uplate i dugovanja pacijenata deo su Pro paketa.",
        note: "Ranije unete uplate i usluge ostaju vidljive.",
        cta: "Pogledajte Pro paket",
      };
    case "followup":
      return {
        title: "Neka nijedna terapija ne ostane zaboravljena.",
        body: "Automatski zadaci za propuštene termine, kontrole i nezavršene terapije deo su Pro paketa.",
        note: "Postojeći zadaci ostaju vidljivi.",
        cta: "Pogledajte Pro paket",
      };
    case "website":
      return {
        title: "Sajt ordinacije za deset minuta.",
        body: "Napravite sajt od podataka koje već imate u MEDORA-i: radno vreme, usluge i tim. Pacijenti preko njega mogu da zatraže termin.",
        cta: "Pogledajte Pro paket",
      };
    default:
      return { title: "Ova mogućnost nije uključena u vaš paket.", body: "Pogledajte šta uključuju drugi paketi.", cta: "Pogledajte pakete" };
  }
}

export function UpgradePrompt({ trigger, plan, dismissible = true, className }: { trigger: UpgradeTrigger; plan?: string; dismissible?: boolean; className?: string }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    void trackUpgradePromptAction(trigger, "viewed");
  }, [trigger]);
  if (!open) return null;
  const c = copyFor(trigger, plan);
  return (
    <div role="status" className={`relative rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-sm text-slate-800 ${className ?? ""}`}>
      {dismissible && (
        <button type="button" onClick={() => setOpen(false)} className="absolute right-2 top-2 rounded-md p-1 text-slate-500 hover:bg-white hover:text-slate-800" aria-label="Zatvori">
          <X className="size-4" aria-hidden />
        </button>
      )}
      <p className="flex items-start gap-2 pr-6 font-semibold text-slate-900"><Sparkles className="mt-0.5 size-4 shrink-0 text-teal-700" aria-hidden />{c.title}</p>
      <p className="mt-1 pl-6 text-slate-700">{c.body}</p>
      {c.note && <p className="mt-1 pl-6 text-xs text-slate-600">{c.note}</p>}
      <div className="mt-3 pl-6">
        <Link
          href={`/settings/plan?trigger=${trigger}`}
          onClick={() => void trackUpgradePromptAction(trigger, "clicked")}
          className="inline-flex items-center rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
        >
          {c.cta}
        </Link>
      </div>
    </div>
  );
}

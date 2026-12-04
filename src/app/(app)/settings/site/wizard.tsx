"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";
import type { PublicSite } from "@/server/services/site/public-site";
import type { SlugAvailability } from "@/server/services/site/site";
import { SitePhonePreview, type PreviewSettings } from "./phone-preview";
import { PhotosStep, type StepPhoto } from "./photos-step";

export type WizardValues = PreviewSettings & { slug: string; hiddenCategories: string[]; viberPhone: string; whatsappPhone: string };

const STEPS = ["Izgled", "Sadržaj", "Fotografije", "Adresa i objava"] as const;
const LOOKS = [
  { id: "svetao", name: "Svetao", desc: "Moderan i prozračan. Odgovara većini ordinacija." },
  { id: "klasican", name: "Klasičan", desc: "Ozbiljan i pregledan, uz cene pored usluga." },
  { id: "topao", name: "Topao", desc: "Prijatan i nežan, za porodice i decu." },
] as const;
const SWITCHES = [
  { key: "showHours", label: "Radno vreme", source: "Iz podešavanja glavne lokacije" },
  { key: "showServices", label: "Usluge", source: "Iz cenovnika" },
  { key: "showPrices", label: "Cene uz usluge", source: "Prikazuje se „od … RSD“" },
  { key: "showTeam", label: "Naš tim", source: "Stomatolozi iz liste zaposlenih" },
  { key: "showRequestButton", label: "Dugme „Zatražite termin“", source: "Zahtev stiže vama i recepciji" },
] as const;
const SLUG_TEXT = {
  format: "Adresa mora imati 3–30 znakova: mala slova, brojevi i crtica (ne na početku ni kraju).",
  reserved: "Ova adresa je rezervisana. Izaberite drugu.",
  taken: "Ova adresa je zauzeta. Izaberite drugu.",
} as const;
const SLUG_CHECK_DELAY_MS = 350;

type Action = (p: ActionState, fd: FormData) => Promise<ActionState>;

export function SiteWizard({ initial, preview, colors, rootLabel, saveAction, checkSlug, photos, dentists, galleryLimit, priceCategories }: {
  initial: WizardValues;
  photos: StepPhoto[];
  dentists: { id: string; displayName: string }[];
  galleryLimit: number | null;
  priceCategories: { key: string; name: string; count: number }[];
  preview: PublicSite;
  colors: Record<string, string>;
  /** e.g. ".mediva.rs" or " (pregled: …/s/)" */
  rootLabel: string;
  saveAction: Action;
  checkSlug: (slug: string) => Promise<SlugAvailability>;
}) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<WizardValues>(initial);
  const [slugState, setSlugState] = useState<SlugAvailability | "checking">({ isAvailable: true });
  const set = <K extends keyof WizardValues>(key: K, value: WizardValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  useEffect(() => {
    let isCurrent = true;
    const timer = setTimeout(() => {
      setSlugState("checking");
      checkSlug(values.slug).then((r) => { if (isCurrent) setSlugState(r); }, () => { if (isCurrent) setSlugState({ isAvailable: true }); });
    }, SLUG_CHECK_DELAY_MS);
    return () => { isCurrent = false; clearTimeout(timer); };
  }, [values.slug, checkSlug]);

  const canPublish = slugState !== "checking" && slugState.isAvailable;

  return (
    <ActionForm action={saveAction} className="space-y-6">
      {/* Every value is posted from every step, so saving works from anywhere. */}
      <input type="hidden" name="slug" value={values.slug} />
      <input type="hidden" name="look" value={values.look} />
      <input type="hidden" name="color" value={values.color} />
      <input type="hidden" name="about" value={values.about} />
      <input type="hidden" name="viberPhone" value={values.viberPhone} />
      <input type="hidden" name="whatsappPhone" value={values.whatsappPhone} />
      {SWITCHES.map((s) => <input key={s.key} type="hidden" name={s.key} value={values[s.key] ? "on" : ""} />)}
      {values.hiddenCategories.map((c) => <input key={c} type="hidden" name="hiddenCategories[]" value={c} />)}

      <ol className="flex flex-wrap gap-2 text-sm font-semibold" aria-label="Koraci">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button type="button" onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined}
              className={cn("rounded-full px-3 py-1.5", i === step ? "bg-slate-900 text-white" : i < step ? "bg-teal-50 text-teal-800" : "bg-slate-100 text-slate-600")}>
              {i + 1} · {label}{i < step ? " ✓" : ""}
            </button>
          </li>
        ))}
      </ol>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          {step === 0 && (
            <>
              <StepHeading title="Kako sajt treba da izgleda?" lead="Sadržaj je isti u sva tri izgleda, menja se samo utisak. Možete ga promeniti bilo kada." />
              <div className="grid gap-3 sm:grid-cols-3">
                {LOOKS.map((l) => (
                  <button key={l.id} type="button" onClick={() => set("look", l.id)} aria-pressed={values.look === l.id}
                    className={cn("rounded-xl border bg-white p-4 text-left", values.look === l.id ? "border-teal-600 ring-2 ring-teal-100" : "border-slate-200 hover:border-slate-300")}>
                    <span className="block font-semibold text-slate-900">{l.name}</span>
                    <span className="mt-1 block text-sm text-slate-600">{l.desc}</span>
                  </button>
                ))}
              </div>
              <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
                <legend className="px-1 text-sm font-semibold text-slate-900">Boja ordinacije</legend>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(colors).map(([id, hex]) => (
                    <button key={id} type="button" onClick={() => set("color", id)} aria-pressed={values.color === id} aria-label={`Boja ${id}`}
                      className={cn("size-9 rounded-full border-[3px] border-white", values.color === id ? "ring-2 ring-teal-600" : "ring-1 ring-slate-300")}
                      style={{ background: hex }} />
                  ))}
                </div>
              </fieldset>
            </>
          )}

          {step === 1 && (
            <>
              <StepHeading title="Šta pacijenti vide na sajtu?" lead="Sve je već popunjeno iz aplikacije. Isključite ono što ne želite da bude javno." />
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
                {SWITCHES.map((s) => (
                  <div key={s.key} className="flex items-center justify-between gap-4 py-3">
                    <span className="min-w-0"><span className="block font-medium text-slate-900">{s.label}</span><span className="block text-sm text-slate-500">{s.source}</span></span>
                    <button type="button" role="switch" aria-checked={values[s.key]} aria-label={s.label} onClick={() => set(s.key, !values[s.key])}
                      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", values[s.key] ? "bg-teal-700" : "bg-slate-300")}>
                      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left]", values[s.key] ? "left-[1.375rem]" : "left-0.5")} />
                    </button>
                  </div>
                ))}
              </div>
              {values.showServices && priceCategories.length > 0 && (
                <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
                  <legend className="px-1 text-sm font-semibold text-slate-900">Kategorije cenovnika na sajtu</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {priceCategories.map((c) => (
                      <label key={c.key} className="flex items-center gap-2 text-sm text-slate-800">
                        <input type="checkbox" checked={!values.hiddenCategories.includes(c.key)}
                          onChange={(e) => set("hiddenCategories", e.target.checked ? values.hiddenCategories.filter((k) => k !== c.key) : [...values.hiddenCategories, c.key])} />
                        {c.name} <span className="text-slate-500">({c.count})</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <label className="block text-sm font-medium text-slate-900">
                Nekoliko reči o ordinaciji
                <textarea value={values.about} onChange={(e) => set("about", e.target.value.slice(0, 400))} rows={3}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" placeholder="Npr. Porodična stomatološka ordinacija u centru grada." />
                <span className="mt-1 block font-normal text-slate-500">Jedna do tri rečenice. Ne navodite podatke o pacijentima.</span>
              </label>
              <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
                <legend className="px-1 text-sm font-semibold text-slate-900">Viber i WhatsApp dugmad</legend>
                <p className="mb-3 text-sm text-slate-500">Pacijent vam piše jednim dodirom. Ostavite prazno ako ne koristite.</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["viberPhone", "whatsappPhone"] as const).map((key) => (
                    <label key={key} className="block text-sm font-medium text-slate-900">
                      {key === "viberPhone" ? "Viber broj" : "WhatsApp broj"}
                      <input type="tel" value={values[key]} onChange={(e) => set(key, e.target.value.slice(0, 20))} placeholder="064 123 4567"
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
                      {preview.contact.phone && values[key] !== preview.contact.phone && (
                        <button type="button" onClick={() => set(key, preview.contact.phone ?? "")} className="mt-1 text-xs font-semibold text-teal-700 underline">
                          Isto kao telefon ordinacije
                        </button>
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          {step === 2 && (
            <>
              <StepHeading title="Fotografije ordinacije" lead="Prave fotografije prostora i tima čine sajt mnogo uverljivijim. Sve je opciono." />
              <PhotosStep photos={photos} dentists={dentists} galleryLimit={galleryLimit} />
            </>
          )}

          {step === 3 && (
            <>
              <StepHeading title="Gde će sajt biti?" lead="Izaberite adresu. Ništa se ne objavljuje dok ne kliknete „Objavi sajt“." />
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <label htmlFor="site-slug" className="text-sm font-semibold text-slate-900">Adresa sajta</label>
                <div className={cn("mt-1 flex max-w-xl overflow-hidden rounded-lg border", canPublish || slugState === "checking" ? "border-slate-300" : "border-red-300")}>
                  <input id="site-slug" value={values.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-").slice(0, 30))}
                    autoComplete="off" spellCheck={false} className="min-w-0 flex-1 px-3 py-2 font-semibold outline-none" aria-describedby="site-slug-status" />
                  <span className="flex items-center bg-slate-50 px-3 text-sm text-slate-500">{rootLabel}</span>
                </div>
                <p id="site-slug-status" className={cn("mt-2 text-sm font-medium", slugState === "checking" ? "text-slate-500" : slugState.isAvailable ? "text-teal-700" : "text-red-700")} aria-live="polite">
                  {slugState === "checking" ? "Proveravam…" : slugState.isAvailable ? "✓ Adresa je slobodna" : SLUG_TEXT[slugState.reason]}
                </p>
              </div>
              <p className="text-sm text-slate-600">Kada objavite, sajt se sam ažurira kad promenite radno vreme, cenovnik ili tim u aplikaciji.</p>
              <FormMessage />
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <Link href="/settings/site" className="text-sm text-slate-600 hover:text-slate-900">Odustani</Link>
            <div className="flex flex-wrap gap-2">
              {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Nazad</button>}
              {step < STEPS.length - 1 ? (
                <button type="button" onClick={() => setStep(step + 1)} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">Dalje: {STEPS[step + 1].toLowerCase()}</button>
              ) : (
                <>
                  <SubmitButton name="intent" value="draft" variant="secondary">Sačuvaj nacrt</SubmitButton>
                  <SubmitButton name="intent" value="publish" disabled={!canPublish} pendingText="Objavljivanje…">Objavi sajt</SubmitButton>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <span className="text-xs text-slate-500">Ovako sajt vide pacijenti</span>
          <SitePhonePreview site={preview} settings={values} colorHex={colors[values.color] ?? Object.values(colors)[0]} coverUrl={photos.find((p) => p.kind === "cover")?.previewUrl ?? null} hiddenCategories={values.hiddenCategories} />
        </div>
      </div>
    </ActionForm>
  );
}

function StepHeading({ title, lead }: { title: string; lead: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-sm text-slate-600">{lead}</p>
    </div>
  );
}

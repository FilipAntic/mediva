"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Loader2, Mic, RotateCcw, ShieldCheck, Square } from "lucide-react";
import { Waveform } from "@/components/product/waveform";
import { cn } from "@/lib/utils";

type Phase = "idle" | "recording" | "transcribed" | "generating" | "draft" | "approved";
const FIELDS = ["tooth", "procedure", "medication", "followUp"] as const;

/**
 * Dictation SIMULATION. No microphone access, no network: a prepared Serbian example is "typed" out, then a predefined
 * structured draft appears. The visitor can edit fields and "approve" — nothing is saved anywhere.
 */
export function VoiceDemo() {
  const t = useTranslations("demo.voice");
  const [phase, setPhase] = useState<Phase>("idle");
  const [typed, setTyped] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const full = t("transcript");

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);

  function start() {
    clear();
    setPhase("recording");
    setTyped(0);
    const words = full.split(" ");
    let shown = 0;
    words.forEach((w, i) => {
      timers.current.push(setTimeout(() => {
        shown += w.length + 1;
        setTyped(Math.min(shown, full.length));
        if (i === words.length - 1) setPhase("transcribed");
      }, 260 * (i + 1)));
    });
  }
  function stopEarly() {
    clear();
    setTyped(full.length);
    setPhase("transcribed");
  }
  function generate() {
    setPhase("generating");
    timers.current.push(setTimeout(() => {
      setValues(Object.fromEntries(FIELDS.map((f) => [f, t(`values.${f}`)])));
      setPhase("draft");
    }, 1100));
  }
  function reset() {
    clear();
    setPhase("idle");
    setTyped(0);
    setValues({});
  }

  const stepIndex = { idle: -1, recording: 0, transcribed: 1, generating: 1, draft: 2, approved: 3 }[phase];
  const steps = t.raw("steps") as string[];

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm leading-relaxed text-muted">{t("intro")}</p>
      <ol className="flex flex-wrap gap-2" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === stepIndex ? "step" : undefined}
            className={cn("rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset", i < stepIndex ? "bg-teal-50 text-teal-ink ring-teal-100" : i === stepIndex ? "bg-navy text-white ring-navy" : "bg-white text-muted ring-line")}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-5">
          <div className="flex items-center gap-4">
            {phase === "recording" ? (
              <button type="button" onClick={stopEarly} className="relative flex size-14 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-lift">
                <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />
                <Square className="relative size-5 fill-current" aria-hidden /><span className="sr-only">{t("recording")}</span>
              </button>
            ) : (
              <button type="button" onClick={start} disabled={phase === "generating"} className="flex size-14 shrink-0 items-center justify-center rounded-full bg-navy text-white shadow-lift transition hover:bg-navy-700 disabled:opacity-50">
                <Mic className="size-6" aria-hidden /><span className="sr-only">{t("start")}</span>
              </button>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{phase === "recording" ? t("recording") : t("start")}</p>
              <Waveform bars={32} active={phase === "recording"} className={cn("mt-1 h-7", phase !== "recording" && "opacity-30")} />
            </div>
          </div>
          <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-muted">{t("transcriptTitle")}</h3>
          <p lang="sr-Latn" aria-live="polite" className="mt-2 min-h-[4.5rem] rounded-lg bg-canvas p-3 text-[0.9375rem] leading-relaxed">
            {full.slice(0, typed)}{phase === "recording" && <span aria-hidden className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-teal align-middle" />}
          </p>
          {typed >= full.length && <p className="mt-2 text-xs text-muted">{t("normalized")}</p>}
          {(phase === "transcribed" || phase === "generating") && (
            <button type="button" onClick={generate} disabled={phase === "generating"} className="mt-4 inline-flex items-center gap-2 rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-70">
              {phase === "generating" ? <><Loader2 className="size-4 animate-spin" aria-hidden />{t("generating")}</> : t("generate")}
            </button>
          )}
        </section>
        <section className={cn("rounded-xl border bg-white p-5 transition-opacity", phase === "draft" || phase === "approved" ? "border-line opacity-100" : "border-dashed border-line-strong opacity-60")} aria-live="polite">
          <h3 className="font-display font-bold">{t("draftTitle")}</h3>
          {phase === "approved" ? (
            <div className="mt-4 rounded-lg bg-teal-50 p-4 ring-1 ring-inset ring-teal-100">
              <p className="flex items-center gap-2 font-semibold text-teal-ink"><CheckCircle2 className="size-5" aria-hidden />{t("approvedTitle")}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{t("approvedBody")}</p>
            </div>
          ) : phase === "draft" ? (
            <form onSubmit={(e) => { e.preventDefault(); setPhase("approved"); }} className="mt-3 space-y-3">
              {FIELDS.map((f) => (
                <div key={f}>
                  <label htmlFor={`vf-${f}`} className="text-xs font-semibold text-muted">{t(`fields.${f}`)}</label>
                  <input id={`vf-${f}`} value={values[f] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-lg border border-line-strong px-3 text-sm focus:border-teal-ink focus:outline-none focus:ring-2 focus:ring-teal/25" />
                  <p className="mt-1 text-[11px] text-muted">{t("source")}: <q lang="sr-Latn" className="italic">{t(`sources.${f}`)}</q></p>
                </div>
              ))}
              <p className="text-xs text-muted">{t("editHint")}</p>
              <button type="submit" className="inline-flex items-center gap-2 rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700">{t("approve")}</button>
            </form>
          ) : (
            <ul aria-hidden className="mt-4 space-y-3">{FIELDS.map((f) => <li key={f} className="h-10 rounded-lg bg-canvas" />)}</ul>
          )}
          <p className="mt-4 flex gap-2 text-xs leading-relaxed text-muted"><ShieldCheck className="size-4 shrink-0 text-teal-ink" aria-hidden />{t("disclaimer")}</p>
        </section>
      </div>
      {phase !== "idle" && (
        <button type="button" onClick={reset} className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><RotateCcw className="size-4" aria-hidden />{t("reset")}</button>
      )}
    </div>
  );
}

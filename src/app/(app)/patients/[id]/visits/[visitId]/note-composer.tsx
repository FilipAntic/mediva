"use client";

import { useEffect, useRef, useState } from "react";
import { FileAudio, Loader2, Mic, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import type { ActionState } from "@/lib/action-state";
import { NoteEditor, type AiFieldMeta, type NoteValues } from "./visit-forms";
import { extractAction, transcribeAction } from "../dictation-actions";
import type { DictationDraft, DictationTranscript } from "@/server/services/clinical/dictation";

const MAX_SECONDS = 240;
const LONG_TEXT: (keyof NoteValues)[] = ["chiefComplaint", "findings", "treatmentText", "recommendations"];

type Phase =
  | { kind: "idle" }
  | { kind: "recording"; seconds: number }
  | { kind: "transcribing" }
  | { kind: "extracting" }
  | { kind: "error"; message: string };

function pickMimeType(): string {
  for (const t of ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"]) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) return t;
  }
  return "";
}

/**
 * AI fills only EMPTY fields; text the dentist already wrote is kept and AI text is appended to long fields.
 * Nothing is saved until the dentist clicks save/sign in the editor.
 */
function merge(base: NoteValues, ai: DictationDraft) {
  const values: NoteValues = { ...base };
  const meta: AiFieldMeta = {};
  const kept: string[] = [];
  for (const [key, f] of Object.entries(ai.draft?.fields ?? {}) as [keyof NoteValues, { value: string; evidence: string | null; uncertain: boolean }][]) {
    const current = base[key];
    if (!current) {
      values[key] = f.value;
    } else if (LONG_TEXT.includes(key)) {
      values[key] = `${current}\n${f.value}`;
    } else {
      kept.push(key);
      continue;
    }
    meta[key] = { evidence: f.evidence, uncertain: f.uncertain };
  }
  return { values, meta, kept };
}

export function NoteComposer({
  visitId, action, initial, canSign, dictationEnabled,
}: {
  visitId: string;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial?: NoteValues;
  canSign: boolean;
  dictationEnabled: boolean;
}) {
  const base: NoteValues = initial ?? { chiefComplaint: null, findings: null, diagnosisCode: null, diagnosisText: null, treatmentText: null, recommendations: null, followUpDate: null };
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [transcript, setTranscript] = useState<DictationTranscript | null>(null);
  const [draft, setDraft] = useState<DictationDraft | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const cancelled = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  async function send(blob: Blob, name: string) {
    setPhase({ kind: "transcribing" });
    setTranscript(null);
    setDraft(null);
    const fd = new FormData();
    fd.append("audio", blob, name);
    const transcribed = await transcribeAction(visitId, fd);
    if (!transcribed.ok) return setPhase({ kind: "error", message: transcribed.message });
    // Show the transcript right away; the note fields follow when extraction finishes.
    setTranscript(transcribed);
    setPhase({ kind: "extracting" });
    const extracted = await extractAction(transcribed.transcriptionId);
    if (!extracted.ok) return setPhase({ kind: "error", message: extracted.message });
    setDraft(extracted);
    setPhase(extracted.error ? { kind: "error", message: extracted.error } : { kind: "idle" });
  }

  async function start() {
    const mimeType = pickMimeType();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return setPhase({ kind: "error", message: "Mikrofon nije dostupan. Dozvolite pristup mikrofonu u pregledaču ili otpremite snimak." });
    }
    const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32000 });
    chunks.current = [];
    cancelled.current = false;
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
      if (cancelled.current) return setPhase({ kind: "idle" });
      const type = (rec.mimeType || mimeType || "audio/webm").split(";")[0];
      void send(new Blob(chunks.current, { type }), type.includes("mp4") ? "diktat.m4a" : "diktat.webm");
    };
    recorder.current = rec;
    rec.start(1000);
    setPhase({ kind: "recording", seconds: 0 });
    timer.current = setInterval(() => {
      setPhase((p) => {
        if (p.kind !== "recording") return p;
        if (p.seconds + 1 >= MAX_SECONDS) rec.stop();
        return { kind: "recording", seconds: p.seconds + 1 };
      });
    }, 1000);
  }

  function stop(cancel = false) {
    cancelled.current = cancel;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  const merged = draft ? merge(base, draft) : null;
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-4">
      {dictationEnabled && (
        <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-4">
          <div className="flex flex-wrap items-center gap-3">
            {phase.kind === "recording" ? (
              <>
                <span className="flex items-center gap-2 text-sm font-medium text-red-700">
                  <span className="size-2.5 animate-pulse rounded-full bg-red-600" aria-hidden /> Snimanje {mmss(phase.seconds)} / {mmss(MAX_SECONDS)}
                </span>
                <Button size="sm" onClick={() => stop(false)}><Square aria-hidden />Završi i obradi</Button>
                <Button size="sm" variant="ghost" onClick={() => stop(true)}><X aria-hidden />Odbaci</Button>
              </>
            ) : phase.kind === "transcribing" || phase.kind === "extracting" ? (
              <span className="flex items-center gap-2 text-sm text-teal-800" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {phase.kind === "transcribing" ? "Transkripcija diktata…" : "AI popunjava polja beleške…"}
              </span>
            ) : (
              <>
                <Button size="sm" onClick={start}><Mic aria-hidden />Diktiraj</Button>
                <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}><FileAudio aria-hidden />Otpremi snimak</Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="audio/*"
                  className="sr-only"
                  aria-label="Otpremi audio snimak diktata"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void send(f, f.name);
                    e.target.value = "";
                  }}
                />
                <span className="text-xs text-slate-600">Diktirajte na srpskom. Ne izgovarajte ime pacijenta. Sve predloge proverite pre potpisa.</span>
              </>
            )}
          </div>
          {phase.kind === "error" && <Alert tone="error" className="mt-3">{phase.message}</Alert>}
          {transcript && (
            <div className="mt-3 space-y-2">
              {draft?.draft && draft.draft.warnings.length > 0 && (
                <Alert tone="warning" title="Proverite">
                  <ul className="list-disc pl-4">{draft.draft.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
                </Alert>
              )}
              {merged && merged.kept.length > 0 && (
                <p className="text-xs text-slate-600">Postojeće vrednosti su zadržane, AI predlog nije primenjen na: {merged.kept.join(", ")}.</p>
              )}
              {draft?.draft?.unassigned && <p className="text-xs text-slate-600"><strong>Nerazvrstano iz diktata:</strong> {draft.draft.unassigned}</p>}
              <details className="text-sm" open={phase.kind === "extracting" || undefined}>
                <summary className="cursor-pointer text-xs font-medium text-teal-800">Transkript diktata</summary>
                <p className="mt-2 whitespace-pre-line rounded-md bg-white p-3 text-slate-800">{transcript.transcript}</p>
              </details>
            </div>
          )}
        </div>
      )}
      <NoteEditor
        key={draft?.extractionId ?? "base"}
        action={action}
        initial={merged?.values ?? base}
        canSign={canSign}
        ai={merged?.meta}
        aiExtractionId={draft?.extractionId ?? null}
      />
    </div>
  );
}

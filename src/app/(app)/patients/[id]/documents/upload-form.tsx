"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { inputBase } from "@/components/form";
import { t } from "@/i18n";
import { DOCUMENT_KINDS, DOCUMENT_MAX_BYTES } from "@/lib/validation";
import { DOCUMENT_BUCKET } from "@/server/storage/types";
import { finalizeUploadAction, initUploadAction } from "./actions";

type Phase = { kind: "idle" } | { kind: "busy"; step: string } | { kind: "error"; message: string } | { kind: "done" };

function guessKind(file: File): string {
  if (file.type === "application/pdf") return "pdf";
  if (/rvg|rtg|xray|ortopan|opg/i.test(file.name)) return "xray";
  return file.type.startsWith("image/") ? "photo" : "other";
}

export function UploadForm({ patientId }: { patientId: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState("xray");
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return setPhase({ kind: "error", message: "Izaberite fajl." });
    if (file.size > DOCUMENT_MAX_BYTES) return setPhase({ kind: "error", message: "Fajl je veći od 25 MB." });
    const form = e.currentTarget;
    const fd = new FormData(form);
    const teeth = String(fd.get("teeth") ?? "").split(/[\s,;]+/).filter(Boolean);

    setPhase({ kind: "busy", step: "Priprema…" });
    const init = await initUploadAction(patientId, {
      kind, title, fileName: file.name, mimeType: file.type, sizeBytes: file.size,
      takenAt: fd.get("takenAt") || null, toothNumbers: teeth,
    });
    if (!init.ok) return setPhase({ kind: "error", message: Object.values(init.fieldErrors ?? {})[0] ?? init.message });

    setPhase({ kind: "busy", step: "Otpremanje…" });
    // Direct, private upload to storage with a one-time signed token (the file never passes through the app server).
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await supabase.storage.from(DOCUMENT_BUCKET).uploadToSignedUrl(init.storageKey, init.token, file, { contentType: file.type });
    if (error) return setPhase({ kind: "error", message: "Otpremanje nije uspelo. Proverite vezu i pokušajte ponovo." });

    setPhase({ kind: "busy", step: "Provera fajla…" });
    const fin = await finalizeUploadAction(patientId, init.documentId);
    if (!fin.ok) return setPhase({ kind: "error", message: fin.message });

    setPhase({ kind: "done" });
    setFile(null);
    setTitle("");
    form.reset();
    router.refresh();
  }

  const busy = phase.kind === "busy";
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="file" className="block text-sm font-medium text-slate-700">Fajl (JPG, PNG, WEBP, PDF; do 25 MB)</label>
        <input
          ref={fileRef}
          id="file"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            if (f) {
              setKind(guessKind(f));
              if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
            }
          }}
          className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-teal-800 hover:file:bg-teal-100"
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="kind" className="block text-sm font-medium text-slate-700">Vrsta</label>
          <select id="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputBase}>
            {DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{t.documentKind[k]}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="title" className="block text-sm font-medium text-slate-700">Naziv</label>
          <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className={inputBase} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="takenAt" className="block text-sm font-medium text-slate-700">Datum snimka / dokumenta</label>
          <input id="takenAt" name="takenAt" type="date" className={inputBase} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="teeth" className="block text-sm font-medium text-slate-700">Zubi (opciono)</label>
          <input id="teeth" name="teeth" placeholder="npr. 36, 37" className={inputBase} />
        </div>
      </div>
      {phase.kind === "error" && <Alert tone="error">{phase.message}</Alert>}
      {phase.kind === "done" && <Alert tone="success">Dokument je sačuvan.</Alert>}
      <Button type="submit" disabled={busy || !file}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
        {busy ? phase.step : "Otpremi"}
      </Button>
    </form>
  );
}

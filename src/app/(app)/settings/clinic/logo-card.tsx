"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { uploadSitePhoto } from "@/components/site-photo-upload";
import { deleteLogoAction, finalizeLogoUploadAction, initLogoUploadAction } from "./logo-actions";

const actions = { init: initLogoUploadAction, finalize: finalizeLogoUploadAction };

/** Upload, replace or remove the institution's logo (menu, printed plans, laboratory results, website). */
export function LogoCard({ logo, usedFor }: { logo: { id: string; previewUrl: string } | null; usedFor: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    setBusy("Otpremanje loga…");
    const message = await uploadSitePhoto(file, { kind: "logo" }, actions).catch(() => "Ova slika ne može da se otvori. Probajte PNG ili JPG.");
    if (message) setError(message);
    setBusy(null);
    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  async function remove() {
    if (!logo) return;
    setError(null);
    setBusy("Uklanjanje…");
    const r = await deleteLogoAction(logo.id);
    if (!r.ok) setError(r.message);
    setBusy(null);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Logo" description={`Prikazuje se ${usedFor}. PNG sa providnom pozadinom izgleda najbolje.`} />
      <CardBody className="space-y-4">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex h-24 w-48 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
            {logo
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL to a private bucket
              ? <img src={logo.previewUrl} alt="Logo ustanove" className="max-h-full max-w-full object-contain" />
              : <span className="text-sm text-slate-400">Nema loga</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="logo-file" onChange={(e) => upload(e.target.files)} disabled={!!busy} />
            <label htmlFor="logo-file" className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white shadow-sm hover:bg-teal-800 ${busy ? "pointer-events-none opacity-50" : ""}`}>
              <ImagePlus className="size-4" aria-hidden />{logo ? "Zameni logo" : "Dodaj logo"}
            </label>
            {logo && <Button variant="danger-outline" onClick={remove} disabled={!!busy}><Trash2 aria-hidden />Ukloni</Button>}
          </div>
        </div>
        {(busy || error) && (
          <p role={error ? "alert" : "status"} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${error ? "bg-red-50 text-red-800" : "bg-slate-100 text-slate-700"}`}>
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}{error ?? busy}
          </p>
        )}
      </CardBody>
    </Card>
  );
}

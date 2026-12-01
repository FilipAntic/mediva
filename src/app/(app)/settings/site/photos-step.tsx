"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { SITE_PHOTO_BUCKET } from "@/server/storage/types";
import { deleteSitePhotoAction, finalizeSitePhotoAction, initSitePhotoAction } from "./actions";

export interface StepPhoto {
  id: string;
  kind: "logo" | "cover" | "gallery" | "dentist";
  providerId: string | null;
  previewUrl: string | null;
}

type Target = { kind: "logo" } | { kind: "cover" } | { kind: "gallery" } | { kind: "dentist"; providerId: string };

const MAX_EDGE_PX = 2000;
const LOGO_MAX_EDGE_PX = 600;
const JPEG_QUALITY = 0.85;

/**
 * Resize in the browser before uploading: smaller files, faster sites, and re-encoding drops hidden metadata
 * (camera, GPS location) that phone photos carry.
 */
/** Logos keep transparency (PNG); photos become JPEG. */
async function prepareImage(file: File, type: "image/jpeg" | "image/png"): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const maxEdge = type === "image/png" ? LOGO_MAX_EDGE_PX : MAX_EDGE_PX;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), type, JPEG_QUALITY));
}

async function uploadOne(file: File, target: Target): Promise<string | null> {
  const mimeType = target.kind === "logo" ? "image/png" : "image/jpeg";
  const blob = await prepareImage(file, mimeType);
  const init = await initSitePhotoAction({ kind: target.kind, providerId: target.kind === "dentist" ? target.providerId : null, mimeType, sizeBytes: blob.size });
  if (!init.ok) return init.message;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.storage.from(SITE_PHOTO_BUCKET).uploadToSignedUrl(init.storageKey, init.token, blob, { contentType: mimeType });
  if (error) return "Otpremanje nije uspelo. Proverite vezu i pokušajte ponovo.";
  const fin = await finalizeSitePhotoAction(init.photoId);
  return fin.ok ? null : fin.message;
}

export function PhotosStep({ photos, dentists, galleryLimit }: {
  photos: StepPhoto[];
  dentists: { id: string; displayName: string }[];
  /** null = no plan limit */
  galleryLimit: number | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cover = photos.find((p) => p.kind === "cover");
  const logo = photos.find((p) => p.kind === "logo");
  const gallery = photos.filter((p) => p.kind === "gallery");
  const dentistPhoto = (id: string) => photos.find((p) => p.kind === "dentist" && p.providerId === id);
  const galleryFull = galleryLimit !== null && gallery.length >= galleryLimit;

  async function upload(files: FileList | null, target: Target, label: string) {
    if (!files?.length) return;
    setError(null);
    for (const [i, file] of [...files].entries()) {
      setBusy(files.length > 1 ? `${label} (${i + 1}/${files.length})…` : `${label}…`);
      const message = await uploadOne(file, target).catch(() => "Ova fotografija ne može da se otvori. Probajte JPG ili PNG.");
      if (message) {
        setError(message);
        break;
      }
    }
    setBusy(null);
    router.refresh();
  }

  async function remove(photoId: string) {
    setError(null);
    setBusy("Uklanjanje…");
    const r = await deleteSitePhotoAction(photoId);
    if (!r.ok) setError(r.message);
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {(busy || error) && (
        <p role={error ? "alert" : "status"} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${error ? "bg-red-50 text-red-800" : "bg-slate-100 text-slate-700"}`}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}{error ?? busy}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Logo</h3>
        <p className="text-sm text-slate-500">Prikazuje se u zaglavlju sajta, na kartici pregledača i kada neko podeli link. Najbolje PNG sa providnom pozadinom.</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {logo?.previewUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={logo.previewUrl} alt="Logo" className="h-16 w-32 rounded-lg bg-slate-50 object-contain p-2" />
            : <span className="flex h-16 w-32 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">Bez loga: naziv</span>}
          <div className="flex flex-wrap gap-2">
            <FilePick label={logo ? "Zameni logo" : "Dodajte logo"} disabled={!!busy} onPick={(f) => upload(f, { kind: "logo" }, "Otpremanje loga")} />
            {logo && <RemoveButton disabled={!!busy} onClick={() => remove(logo.id)} />}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Naslovna fotografija</h3>
        <p className="text-sm text-slate-500">Prva slika koju pacijent vidi. Najbolje izgleda prostorija ordinacije, horizontalno.</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {cover?.previewUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={cover.previewUrl} alt="Naslovna fotografija" className="h-28 w-44 rounded-lg object-cover" />
            : <span className="flex h-28 w-44 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-500">Koristi se slika izgleda</span>}
          <div className="flex flex-wrap gap-2">
            <FilePick label={cover ? "Zameni fotografiju" : "Izaberite fotografiju"} disabled={!!busy} onPick={(f) => upload(f, { kind: "cover" }, "Otpremanje naslovne fotografije")} />
            {cover && <RemoveButton disabled={!!busy} onClick={() => remove(cover.id)} />}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">Galerija</h3>
          <span className="text-xs text-slate-500">{gallery.length}{galleryLimit !== null ? ` od ${galleryLimit}` : ""} fotografija</span>
        </div>
        <p className="text-sm text-slate-500">Prostorije, oprema, čekaonica. Možete izabrati više fotografija odjednom.</p>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {gallery.map((p) => (
            <li key={p.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.previewUrl && <img src={p.previewUrl} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />}
              <button type="button" disabled={!!busy} onClick={() => remove(p.id)} aria-label="Ukloni fotografiju"
                className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1.5 text-slate-700 shadow hover:text-red-700 disabled:opacity-50">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
          {!galleryFull && (
            <li><FilePick label="Dodaj" multiple tile disabled={!!busy} onPick={(f) => upload(f, { kind: "gallery" }, "Otpremanje galerije")} /></li>
          )}
        </ul>
        {galleryFull && <p className="mt-2 text-xs text-slate-500">Galerija je puna za vaš paket. Uklonite neku fotografiju da biste dodali novu.</p>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Naš tim</h3>
        <p className="text-sm text-slate-500">Bez fotografije se prikazuju inicijali.</p>
        <ul className="mt-3 divide-y divide-slate-100">
          {dentists.map((d) => {
            const photo = dentistPhoto(d.id);
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-3">
                  {photo?.previewUrl
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={photo.previewUrl} alt="" className="size-11 rounded-full object-cover" />
                    : <span className="flex size-11 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-500">foto</span>}
                  <span className="text-sm font-medium text-slate-900">{d.displayName}</span>
                </span>
                <span className="flex gap-2">
                  <FilePick label={photo ? "Zameni" : "Dodaj fotografiju"} disabled={!!busy} onPick={(f) => upload(f, { kind: "dentist", providerId: d.id }, `Otpremanje fotografije: ${d.displayName}`)} />
                  {photo && <RemoveButton disabled={!!busy} onClick={() => remove(photo.id)} />}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="text-xs text-slate-500">
        Fotografije se pre slanja smanjuju, a skriveni podaci iz telefona (npr. lokacija) se uklanjaju.
        Ne objavljujte fotografije pacijenata bez njihove pisane saglasnosti.
      </p>
    </div>
  );
}

function FilePick({ label, onPick, disabled, multiple, tile }: { label: string; onPick: (files: FileList | null) => void; disabled?: boolean; multiple?: boolean; tile?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => { onPick(e.target.files); e.target.value = ""; }} />
      <button type="button" disabled={disabled} onClick={() => ref.current?.click()}
        className={tile
          ? "flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-sm font-medium text-slate-600 hover:border-teal-500 hover:text-teal-700 disabled:opacity-50"
          : "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"}>
        <ImagePlus className="size-4" aria-hidden />{label}
      </button>
    </>
  );
}

function RemoveButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
      <Trash2 className="size-4" aria-hidden />Ukloni
    </button>
  );
}

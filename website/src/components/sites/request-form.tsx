"use client";

import { useActionState } from "react";
import { submitSiteRequest, type SiteRequestState } from "@/server/site-request-action";

const MESSAGES: Record<Exclude<SiteRequestState["status"], "idle" | "sent">, string> = {
  invalid: "Proverite ime i broj telefona.",
  rate_limited: "Poslali ste više zahteva. Pokušajte ponovo kasnije ili nas pozovite.",
  not_configured: "Slanje zahteva još nije podešeno. Pozovite nas telefonom.",
  failed: "Zahtev nije poslat. Pokušajte ponovo ili nas pozovite telefonom.",
};

/**
 * "Zatražite termin": name, phone and a preferred time of day. No health questions on purpose.
 * Success is shown only when the clinic confirmed it received the request.
 */
export function RequestForm({ slug, tone }: { slug: string; tone: { field: string; button: string; text: string; error: string } }) {
  const [state, action, pending] = useActionState(submitSiteRequest.bind(null, slug), { status: "idle" } as SiteRequestState);
  if (state.status === "sent") {
    return <p role="status" className={`rounded-xl p-4 font-semibold ${tone.text}`}>Hvala! Zahtev je poslat. Ordinacija će vas pozvati da dogovorite termin.</p>;
  }
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end" noValidate>
      <label className={`flex flex-col gap-1.5 text-sm font-semibold ${tone.text}`}>Ime i prezime
        <input name="name" required autoComplete="name" maxLength={120} className={`h-12 px-4 text-base font-normal text-slate-900 ${tone.field}`} />
      </label>
      <label className={`flex flex-col gap-1.5 text-sm font-semibold ${tone.text}`}>Telefon
        <input name="phone" type="tel" required autoComplete="tel" maxLength={20} className={`h-12 px-4 text-base font-normal text-slate-900 ${tone.field}`} />
      </label>
      <label className={`flex flex-col gap-1.5 text-sm font-semibold ${tone.text}`}>Kada vam odgovara
        <select name="preferredTime" defaultValue="any" className={`h-12 px-3 text-base font-normal text-slate-900 ${tone.field}`}>
          <option value="morning">Pre podne</option>
          <option value="afternoon">Posle podne</option>
          <option value="any">Svejedno</option>
        </select>
      </label>
      {/* Honeypot: hidden from people and screen readers. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px" />
      <button type="submit" disabled={pending} className={`h-12 px-6 font-bold disabled:opacity-60 ${tone.button}`}>{pending ? "Slanje…" : "Pošalji zahtev"}</button>
      {state.status !== "idle" && <p role="alert" className={`sm:col-span-4 text-sm font-semibold ${tone.error}`}>{MESSAGES[state.status]}</p>}
    </form>
  );
}

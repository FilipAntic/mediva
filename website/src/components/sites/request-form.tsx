"use client";

import { useActionState } from "react";
import { submitSiteRequest, type SiteRequestState } from "@/server/site-request-action";

/** Solid white fields with dark text: readable on any panel colour; a clear focus ring for keyboard users. */
const FIELD = "h-12 w-full bg-white px-4 text-base font-normal text-slate-900 placeholder:text-slate-400 shadow-sm outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-white";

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
    <form action={action} className="grid gap-3 sm:grid-cols-3 sm:items-end" noValidate>
      <label className={`flex flex-col gap-1.5 text-sm font-semibold ${tone.text}`}>Ime i prezime
        <input name="name" required autoComplete="name" maxLength={120} placeholder="npr. Petar Petrović" className={`${FIELD} ${tone.field}`} />
      </label>
      <label className={`flex flex-col gap-1.5 text-sm font-semibold ${tone.text}`}>Telefon
        <input name="phone" type="tel" required autoComplete="tel" maxLength={20} placeholder="06x xxx xxxx" className={`${FIELD} ${tone.field}`} />
      </label>
      <label className={`flex flex-col gap-1.5 text-sm font-semibold ${tone.text}`}>Kada vam odgovara
        <select name="preferredTime" defaultValue="any" className={`${FIELD} ${tone.field}`}>
          <option value="morning">Pre podne</option>
          <option value="afternoon">Posle podne</option>
          <option value="any">Svejedno</option>
        </select>
      </label>
      {/* Honeypot: hidden from people and screen readers. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-3">
        <button type="submit" disabled={pending} className={`h-12 whitespace-nowrap px-8 font-bold disabled:opacity-60 ${tone.button}`}>{pending ? "Slanje…" : "Pošalji zahtev"}</button>
        {state.status !== "idle" && <p role="alert" className={`m-0 text-sm font-semibold ${tone.error}`}>{MESSAGES[state.status]}</p>}
      </div>
    </form>
  );
}

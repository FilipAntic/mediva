import type { PublicSite } from "@/server/sites-api";
import { DentistAvatar, Gallery, servicesCount, telHref } from "./site-parts";
import { RequestForm } from "./request-form";

/** Look "Svetao": airy and modern, white with the clinic colour as accent. */
export function SvetaoSite({ site, priceListHref }: { site: PublicSite; priceListHref: string }) {
  const accent = site.colorHex;
  const { address, phone, email } = site.contact;
  return (
    <div className="bg-white text-[#17313d] font-[family-name:var(--font-inter)] text-base leading-relaxed">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <span className="font-[family-name:var(--font-manrope)] text-xl font-extrabold" style={{ color: accent }}>{site.clinicName}</span>
        <nav aria-label="Sadržaj sajta" className="flex flex-wrap gap-x-6 gap-y-1 text-[15px] font-medium text-slate-600">
          {site.priceList && <a href="#usluge" className="hover:text-slate-900">Usluge</a>}
          {site.dentists && <a href="#tim" className="hover:text-slate-900">Tim</a>}
          {site.hours && <a href="#vreme" className="hover:text-slate-900">Radno vreme</a>}
          <a href="#kontakt" className="hover:text-slate-900">Kontakt</a>
        </nav>
        {site.acceptsRequests && <a href="#termin" className="rounded-full px-5 py-2.5 text-[15px] font-semibold text-white" style={{ background: accent }}>Zatražite termin</a>}
      </header>

      <section className="mx-auto flex max-w-6xl flex-wrap items-center gap-10 px-5 pb-16 pt-6">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
          <h1 className="m-0 font-[family-name:var(--font-manrope)] text-[clamp(2.1rem,4.4vw,3.5rem)] font-extrabold leading-[1.08] text-balance">{site.clinicName}</h1>
          {site.about && <p className="m-0 max-w-[52ch] text-lg text-slate-600">{site.about}</p>}
          <div className="flex flex-wrap gap-3">
            {site.acceptsRequests && <a href="#termin" className="rounded-full px-6 py-3.5 font-semibold text-white" style={{ background: accent }}>Zatražite termin</a>}
            {phone && <a href={telHref(phone)} className="rounded-full border border-slate-300 px-6 py-3.5 font-semibold text-slate-900">{phone}</a>}
          </div>
          {address && <p className="m-0 text-sm text-slate-600">{address}</p>}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={site.coverPhoto ?? "/sites/svetao.jpg"} alt="" className="block aspect-[8/5] min-w-0 flex-[1_1_420px] rounded-[28px] object-cover" />
      </section>

      {site.priceList && site.priceList.length > 0 && (
        <section id="usluge" className="bg-[#f3f8f9] px-5 py-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-7">
            <h2 className="m-0 font-[family-name:var(--font-manrope)] text-3xl font-extrabold">Usluge</h2>
            <ul className="m-0 grid list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
              {site.priceList.map((c) => (
                <li key={c.anchor}><a href={`${priceListHref}#${c.anchor}`} className="flex h-full flex-col gap-1 rounded-2xl bg-white p-5 text-inherit no-underline hover:shadow-md">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-sm text-slate-500">{servicesCount(c.items.length)}</span>
                  {c.fromPrice && <span className="text-sm font-semibold tabular-nums" style={{ color: accent }}>{c.fromPrice}</span>}
                </a></li>
              ))}
            </ul>
            <a href={priceListHref} className="self-start font-semibold underline underline-offset-4" style={{ color: accent }}>Ceo cenovnik →</a>
          </div>
        </section>
      )}

      <Gallery photos={site.gallery} title="Ordinacija" rounded="rounded-2xl" headingClass="font-[family-name:var(--font-manrope)] text-3xl font-extrabold" />

      {site.dentists && site.dentists.length > 0 && (
        <section id="tim" className="px-5 py-16">
          <div className="mx-auto flex max-w-6xl flex-col gap-7">
            <h2 className="m-0 font-[family-name:var(--font-manrope)] text-3xl font-extrabold">Naš tim</h2>
            <ul className="m-0 grid list-none gap-6 p-0 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
              {site.dentists.map((d) => (
                <li key={d.name} className="flex items-center gap-4"><DentistAvatar name={d.name} photo={d.photo} colorHex={accent} size={88} /><span className="text-lg font-semibold">{d.name}</span></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="bg-[#f3f8f9] px-5 py-16">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-6">
          {site.hours && (
            <div id="vreme" className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-3xl bg-white p-7">
              <h2 className="m-0 font-[family-name:var(--font-manrope)] text-2xl font-extrabold">Radno vreme</h2>
              {site.hours.map((h) => (
                <div key={h.days} className="flex justify-between gap-3 border-b border-slate-100 pb-2.5 tabular-nums"><span>{h.days}</span><strong className="font-semibold">{h.time}</strong></div>
              ))}
            </div>
          )}
          <div id="kontakt" className="flex min-w-0 flex-[1_1_320px] flex-col gap-3 rounded-3xl bg-white p-7">
            <h2 className="m-0 font-[family-name:var(--font-manrope)] text-2xl font-extrabold">Kontakt</h2>
            {address && <p className="m-0">{address}</p>}
            {phone && <p className="m-0">Telefon: <a href={telHref(phone)} className="font-semibold" style={{ color: accent }}>{phone}</a></p>}
            {email && <p className="m-0">E-mail: {email}</p>}
            {address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.clinicName}, ${address}`)}`} target="_blank" rel="noreferrer" className="font-semibold" style={{ color: accent }}>Otvori u mapama →</a>}
          </div>
        </div>
      </section>

      {site.acceptsRequests && (
        <section id="termin" className="px-5 py-16">
          <div className="mx-auto flex max-w-3xl flex-col gap-4 rounded-[28px] bg-[#17313d] p-[clamp(1.5rem,4vw,2.75rem)]">
            <h2 className="m-0 font-[family-name:var(--font-manrope)] text-3xl font-extrabold text-white">Zatražite termin</h2>
            <p className="m-0 text-[#c7d7dd]">Ostavite ime i telefon. Ordinacija vas zove da potvrdi termin.</p>
            <RequestForm slug={site.slug} tone={{ field: "rounded-xl border-0", button: "rounded-full bg-white text-[#17313d]", text: "text-white", error: "text-amber-200" }} />
          </div>
        </section>
      )}

      <footer className="border-t border-slate-100 px-5 py-7">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 text-sm text-slate-600">
          <span>© {site.clinicName}</span>
          <span>Sajt napravljen u MEDORA-i</span>
        </div>
      </footer>
    </div>
  );
}

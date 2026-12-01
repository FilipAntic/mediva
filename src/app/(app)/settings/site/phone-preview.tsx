import type { PublicSite } from "@/server/services/site/public-site";

export interface PreviewSettings {
  look: "svetao" | "klasican" | "topao";
  color: string;
  about: string;
  showHours: boolean;
  showServices: boolean;
  showPrices: boolean;
  showTeam: boolean;
  showRequestButton: boolean;
}

const LOOK_STYLE = {
  svetao: { ground: "#ffffff", heading: "system-ui, sans-serif", radius: "999px", band: false },
  klasican: { ground: "#ffffff", heading: "Georgia, 'Times New Roman', serif", radius: "4px", band: true },
  topao: { ground: "#fff7f2", heading: "system-ui, sans-serif", radius: "999px", band: false },
} as const;

const PREVIEW_CATEGORIES = 5;

/** A small phone showing the clinic's real public data as the chosen look and switches would present it. */
export function SitePhonePreview({ site, settings, colorHex, coverUrl, hiddenCategories }: { site: PublicSite; settings: PreviewSettings; colorHex: string; coverUrl: string | null; hiddenCategories: string[] }) {
  const look = LOOK_STYLE[settings.look];
  return (
    <div className="w-[18rem] max-w-full overflow-hidden rounded-[2rem] border-[10px] border-slate-900 text-[12px] leading-snug text-slate-800" style={{ background: look.ground }} aria-label="Pregled sajta na telefonu" role="img">
      {look.band && site.hours && (
        <div className="px-3 py-1.5 text-[10px] text-white" style={{ background: colorHex }}>{site.hours[0]?.days}: {site.hours[0]?.time}</div>
      )}
      <div className="flex items-center justify-between px-3 py-2.5">
        <span className="font-bold" style={{ color: colorHex, fontFamily: look.heading }}>{site.clinicName}</span>
        <span aria-hidden>☰</span>
      </div>
      <div className="space-y-2 px-3 pb-3">
        {coverUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={coverUrl} alt="" className="h-24 w-full rounded-xl object-cover" />
          : <div className="h-24 rounded-xl" style={{ background: `linear-gradient(135deg, ${colorHex}, #e2e8f0)` }} aria-hidden />}
        <p className="text-[15px] font-bold leading-tight" style={{ fontFamily: look.heading }}>{site.clinicName}</p>
        {settings.about && <p className="text-slate-600">{settings.about}</p>}
        {settings.showRequestButton && <span className="block py-1.5 text-center font-semibold text-white" style={{ background: colorHex, borderRadius: look.radius }}>Zatražite termin</span>}
      </div>
      {settings.showHours && site.hours && (
        <div className="space-y-0.5 border-t border-slate-200 px-3 py-2">
          <strong>Radno vreme</strong>
          {site.hours.map((h) => <div key={h.days} className="flex justify-between gap-2 text-slate-600"><span>{h.days}</span><span>{h.time}</span></div>)}
        </div>
      )}
      {settings.showServices && site.priceList && site.priceList.length > 0 && (
        <div className="space-y-0.5 border-t border-slate-200 px-3 py-2">
          <strong>Usluge</strong>
          {site.priceList.filter((c) => !hiddenCategories.includes(c.key)).slice(0, PREVIEW_CATEGORIES).map((c) => (
            <div key={c.anchor} className="flex justify-between gap-2 text-slate-600"><span className="truncate">{c.name} · {c.items.length}</span>{settings.showPrices && c.fromPrice && <span className="shrink-0">{c.fromPrice}</span>}</div>
          ))}
          <span className="block pt-0.5 font-semibold" style={{ color: colorHex }}>Ceo cenovnik →</span>
        </div>
      )}
      {settings.showTeam && site.dentists && site.dentists.length > 0 && (
        <div className="border-t border-slate-200 px-3 py-2">
          <strong>Naš tim</strong>
          <p className="text-slate-600">{site.dentists.map((d) => d.name).join(", ")}</p>
        </div>
      )}
      <div className="border-t border-slate-200 px-3 py-2 pb-4 text-slate-600">
        <strong className="text-slate-800">Kontakt</strong><br />{[site.contact.address, site.contact.phone].filter(Boolean).join(" · ") || "Dodajte adresu i telefon u podešavanjima"}
      </div>
    </div>
  );
}

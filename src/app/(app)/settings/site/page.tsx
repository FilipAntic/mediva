import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getSitePreview, getSiteSetup } from "@/server/services/site/site";
import { listSitePhotos } from "@/server/services/site/site-photos";
import { sitePhotoStorage } from "@/server/storage/supabase-storage";
import { publicSiteUrl } from "@/server/site-links";
import { env } from "@/server/env";
import { SITE_COLORS } from "@/lib/validation";
import { NoPermission } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UpgradePrompt } from "@/components/plan/upgrade-prompt";
import { formatDateTime } from "@/lib/dates";
import { checkSlugAction, hideSiteAction, markRequestHandledAction, publishSiteAction, saveSiteAction } from "./actions";
import { SiteWizard } from "./wizard";

export const metadata: Metadata = { title: "Sajt ordinacije" };

const PREFERRED_TIME: Record<string, string> = { morning: "pre podne", afternoon: "posle podne", any: "svejedno" };

export default async function SitePage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinic.settings.manage")) return <NoPermission />;
  if (ctx.lockedModules.has("website")) return <UpgradePrompt trigger="website" plan={ctx.plan} dismissible={false} className="max-w-3xl" />;
  if (!ctx.modules.has("website")) return <NoPermission message="Sajt ordinacije je isključen u Podešavanja → Moduli." />;

  const { edit } = await props.searchParams;
  const [{ site, suggestedSlug, filledFromApp, requests, dentists, priceCategories }, preview] = await Promise.all([getSiteSetup(ctx), getSitePreview(ctx)]);

  if (edit === "1") {
    const photos = await listSitePhotos(ctx, sitePhotoStorage);
    return (
      <SiteWizard
        initial={site ? {
          slug: site.slug, look: site.look, color: site.color, about: site.about ?? "", showHours: site.showHours,
          showServices: site.showServices, showPrices: site.showPrices, showTeam: site.showTeam, showRequestButton: site.showRequestButton, hiddenCategories: site.hiddenCategories,
          viberPhone: site.viberPhone ?? "", whatsappPhone: site.whatsappPhone ?? "",
        } : {
          slug: suggestedSlug, look: "svetao", color: "teal", about: "", showHours: true, showServices: true,
          showPrices: false, showTeam: true, showRequestButton: true, hiddenCategories: [], viberPhone: "", whatsappPhone: "",
        }}
        preview={preview}
        colors={SITE_COLORS}
        rootLabel={env.sitesRootDomain ? `.${env.sitesRootDomain}` : "· adresa za pregled"}
        saveAction={saveSiteAction}
        checkSlug={checkSlugAction}
        photos={photos}
        dentists={dentists}
        galleryLimit={ctx.limits.sitePhotos}
        priceCategories={priceCategories}
      />
    );
  }

  if (!site) {
    return (
      <Card className="max-w-3xl">
        <CardHeader title="Ordinacija još nema sajt" description="Napravićemo ga od podataka koje već imate u MEDORA-i. Vi birate izgled, proveravate tekst i objavljujete. Za ovo vam ne treba niko tehnički." />
        <CardBody className="space-y-4">
          <ul className="space-y-1.5 text-sm text-slate-700">
            <li>✓ Naziv ordinacije{filledFromApp.hasAddress ? ", adresa" : ""}{filledFromApp.hasPhone ? " i telefon" : ""}</li>
            <li>✓ Radno vreme glavne lokacije</li>
            <li>✓ {filledFromApp.services} usluga iz cenovnika</li>
            <li>✓ {filledFromApp.dentists} {filledFromApp.dentists === 1 ? "stomatolog" : "stomatologa"} iz liste zaposlenih</li>
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/settings/site?edit=1" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">Napravite sajt</Link>
            <span className="text-xs text-slate-500">Oko 10 minuta · ništa se ne objavljuje dok ne kliknete „Objavi sajt“</span>
          </div>
        </CardBody>
      </Card>
    );
  }

  const url = publicSiteUrl(site.slug);
  const openRequests = requests.filter((r) => r.status === "open");
  return (
    <div className="max-w-4xl space-y-6">
      <Card>
        <CardHeader
          title={<span className="flex items-center gap-2">Sajt ordinacije <Badge tone={site.status === "published" ? "green" : site.status === "hidden" ? "neutral" : "amber"}>{site.status === "published" ? "Objavljen" : site.status === "hidden" ? "Sakriven" : "Nacrt"}</Badge></span>}
          description={site.status === "published" ? "Sajt se sam ažurira kada promenite radno vreme, cenovnik ili tim u aplikaciji." : "Sajt nije vidljiv pacijentima dok ga ne objavite."}
        />
        <CardBody className="space-y-4">
          {url && <p className="text-base"><a href={url} target="_blank" rel="noreferrer" className="font-semibold text-teal-700 underline">{url.replace(/^https?:\/\//, "")}</a></p>}
          {!url && <p className="text-sm text-amber-800">Adresa sajta još nije podešena na serveru (SITES_ROOT_DOMAIN ili WEBSITE_URL).</p>}
          <div className="flex flex-wrap gap-2">
            {site.status === "published" && url && <a href={url} target="_blank" rel="noreferrer" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">Otvori sajt</a>}
            <Link href="/settings/site?edit=1" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Uredi sajt</Link>
            {site.status !== "published" && <form action={publishSiteAction}><Button type="submit">Objavi sajt</Button></form>}
            {site.status === "published" && <form action={hideSiteAction}><Button type="submit" variant="secondary">Sakrij sajt</Button></form>}
          </div>
          {site.publishedAt && <p className="text-xs text-slate-500">Poslednja objava: {formatDateTime(site.publishedAt, ctx.timezone)}</p>}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={`Zahtevi za termin sa sajta${openRequests.length ? ` (${openRequests.length} novih)` : ""}`} description="Pozovite osobu i zakažite termin u kalendaru, pa označite zahtev kao obrađen." />
        {requests.length === 0 ? (
          <CardBody><p className="text-sm text-slate-500">Još nema zahteva.</p></CardBody>
        ) : (
          <ul className="divide-y divide-slate-100">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <span className="font-medium text-slate-900">{r.name}</span> · <a href={`tel:${r.phone.replace(/[^+0-9]/g, "")}`} className="text-teal-700">{r.phone}</a>
                  <span className="block text-xs text-slate-500">{formatDateTime(r.createdAt, ctx.timezone)}{r.preferredTime ? ` · odgovara: ${PREFERRED_TIME[r.preferredTime] ?? r.preferredTime}` : ""}</span>
                </span>
                {r.status === "open"
                  ? <form action={markRequestHandledAction.bind(null, r.id)}><Button type="submit" size="sm" variant="secondary">Obrađeno</Button></form>
                  : <Badge>Obrađeno</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

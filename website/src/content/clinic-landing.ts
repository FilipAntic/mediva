/**
 * Landing page for paid campaigns aimed at dental practices (Serbian only: the ads run in Serbia).
 * It is noindex and stays out of the menu and the sitemap, so its visits in analytics are campaign visits.
 * Every claim must match what the app really does (../spec.md) and the plans in content/plans.ts.
 */
import type { ScreenKey } from "@/components/product/screens";
import { SIGNUP_URL } from "./plans";

export const CLINIC_LANDING_PATHNAME = "/for-clinics" as const;

/**
 * The ad networks that link here, by the `utm_source` their ads carry. The app accepts the same values
 * as `?izvor=`: keep this list equal to SIGNUP_SOURCES in ../src/lib/signup-source.ts.
 */
const CAMPAIGN_SOURCES = ["meta", "google"] as const;
export type CampaignSource = (typeof CAMPAIGN_SOURCES)[number];

/** Read by the app: ../src/lib/signup-source.ts (SIGNUP_SOURCE_PARAM). */
const SIGNUP_SOURCE_PARAM = "izvor";

/** The ad network a visit came from; null for any other visit, so it is not counted as a campaign. */
export function campaignSourceFromUtm(utmSource: string | string[] | undefined): CampaignSource | null {
  const value = Array.isArray(utmSource) ? utmSource[0] : utmSource;
  return CAMPAIGN_SOURCES.find((source) => source === value) ?? null;
}

/** The app's sign-up with the campaign source, so the app can count sign-ups that came from each ad network. */
export function campaignSignupHref(source: CampaignSource | null, signupUrl: string | null = SIGNUP_URL): string {
  if (!signupUrl) return "/contact";
  if (!source) return signupUrl;
  return `${signupUrl}${signupUrl.includes("?") ? "&" : "?"}${SIGNUP_SOURCE_PARAM}=${source}`;
}

type Item = { title: string; body: string };
/** `screen`: the app screen shown on the card (fictional data, components/product/screens). */
type FeatureItem = Item & { screen: ScreenKey };

export const CLINIC_LANDING = {
  meta: {
    title: "Elektronski karton za stomatološku ordinaciju | Mediva",
    description: "Pacijenti, termini, odontogram i plan terapije na jednom mestu. Besplatno do 100 aktivnih pacijenata, bez kartice i ugovora.",
  },
  hero: {
    eyebrow: "Za stomatološke ordinacije",
    title: "Elektronski karton umesto papira.",
    lead: "Pacijenti, termini, odontogram i plan terapije na jednom mestu — sa računara, tableta ili telefona. Bez instalacije.",
    startFree: "Počnite besplatno",
    demo: "Pogledajte demo",
    trust: ["Besplatno do 100 aktivnih pacijenata", "Bez kartice i ugovora", "Besplatan prenos podataka uz Pro"],
  },
  problems: {
    title: "Prepoznajete li ovo?",
    items: [
      { title: "Kartoni u fasciklama", body: "Traženje kartona dok pacijent čeka i rukopis koji ne može svako da pročita." },
      { title: "Termini u svesci", body: "Jedna sveska na recepciji, a cela ordinacija zavisi od nje." },
      { title: "Pacijenti koji se ne vrate", body: "Niko ne stigne da ih pozove na kontrolu, pa terapija ostane nezavršena." },
    ] satisfies Item[],
  },
  features: {
    title: "Šta dobijate",
    items: [
      { title: "Karton pacijenta", body: "Anamneza, istorija poseta, nalazi i snimci — sve na jednom mestu.", screen: "patient" },
      { title: "Odontogram i plan terapije", body: "Stanje zuba, plan sa cenama koji pacijent može da ponese i pregled onoga što je urađeno.", screen: "odontogramCompact" },
      { title: "Kalendar", body: "Termini po stomatologu i stolici, uz brzo dodavanje novog pacijenta pri zakazivanju.", screen: "calendarCompact" },
      { title: "AI diktiranje", body: "Izgovorite šta ste uradili, a Mediva napravi nacrt beleške. Vi je proverite i potpišete. Snimak glasa se ne čuva.", screen: "voiceCompact" },
      { title: "Praćenje pacijenata", body: "Mediva vas podseti koga treba pozvati na kontrolu.", screen: "followupCompact" },
      { title: "Naplata i dugovanja", body: "Uplate, otvorena dugovanja i pregled prihoda ordinacije.", screen: "balance" },
    ] satisfies FeatureItem[],
  },
  steps: {
    title: "Kako da počnete",
    items: [
      { title: "Registrujte se", body: "Potrebni su samo ime i e-mail. Lozinku postavljate preko linka koji stiže e-mailom." },
      { title: "Podesite ordinaciju", body: "Unesite radno vreme i broj stolica — ostalo ima podrazumevana podešavanja." },
      { title: "Prenesite podatke", body: "Ako podatke vodite u drugom programu, prvo proverimo format. Uz Pro paket prenos je besplatan." },
    ] satisfies Item[],
  },
  plans: {
    title: "Cena",
    items: [
      { title: "Besplatno", body: "Karton, odontogram, plan terapije, kalendar i dokumenti — za 2 korisnika i do 100 aktivnih pacijenata." },
      { title: "Pro — 20 € mesečno", body: "Neograničen broj pacijenata, do 10 korisnika, AI diktiranje, praćenje pacijenata, naplata i sajt ordinacije." },
    ] satisfies Item[],
    allPlans: "Svi paketi i detalji",
  },
  privacy: {
    title: "Vaši podaci",
    body: "Svaki zaposleni ima lični nalog, a vi određujete ko šta vidi. Uvidi u osetljive podatke i izmene se beleže, a podaci svake ordinacije su odvojeni od ostalih.",
  },
  faq: [
    { q: "Da li mi treba nova oprema ili instalacija?", a: "Ne. Mediva radi u veb pregledaču, na računaru, tabletu i telefonu. Za rad recepcije i duže unose preporučujemo računar." },
    { q: "Mogu li da prenesem podatke iz postojećeg programa?", a: "Često da, ali zavisi od programa i formata u kome se podaci mogu izvesti. Pre početka proveravamo izvor i zajedno dogovaramo šta se prenosi." },
    { q: "Da li AI donosi kliničke odluke?", a: "Ne. AI samo organizuje ono što je stomatolog izgovorio. Dijagnozu i terapiju određuje stomatolog, koji proverava nacrt i potpisom potvrđuje belešku." },
    { q: "Da li Mediva izdaje fiskalne račune?", a: "Ne. Fiskalni račun izdaje fiskalna kasa ili ESIR ordinacije. Mediva uz uplatu čuva broj fiskalnog računa." },
  ],
  cta: {
    title: "Probajte na svojoj ordinaciji, bez obaveza.",
    lead: "Registracija traje par minuta, a do 100 aktivnih pacijenata ne plaćate ništa.",
    startFree: "Počnite besplatno",
    presentation: "Zakažite prezentaciju",
  },
} as const;

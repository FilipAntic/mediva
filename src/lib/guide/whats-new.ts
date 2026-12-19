import type { TenantVertical } from "@prisma/client";
import type { Permission } from "@/server/auth/permissions";

export interface NewsItem {
  /** Stored once seen, so never rename it: "news.<name>". */
  key: `news.${string}`;
  /** The day it reached production (ISO date). Members who joined on that day or later do not see it. */
  publishedOn: string;
  title: string;
  body: string;
  href: string;
  linkLabel: string;
  vertical: TenantVertical;
  permissions: readonly Permission[];
  /** Only for members who are active doctors with their own appointments. */
  isForProvidersOnly: boolean;
  /** Also shown once as a card on the dashboard. */
  isHighlighted: boolean;
}

/** Newest first. Every new user-facing feature adds an entry in the same change (see CLAUDE.md). */
export const NEWS_ITEMS: readonly NewsItem[] = [
  {
    key: "news.forms",
    publishedOn: "2026-12-19",
    title: "Obrasci spremni za štampu",
    body: "Upitnik za anamnezu, saglasnosti, plan terapije i postoperativno uputstvo sada su u meniju Obrasci. Odštampajte ih ili preuzmite Word verziju i prilagodite je.",
    href: "/forms",
    linkLabel: "Otvori obrasce",
    vertical: "dental",
    permissions: [],
    isForProvidersOnly: false,
    isHighlighted: false,
  },
  {
    key: "news.guide",
    publishedOn: "2026-12-18",
    title: "Vodič kroz Medivu",
    body: "Kratak vodič pokazuje kako se koriste Početna, Kalendar i karton pacijenta. Pokrenite ga na stranici Moj nalog, gde birate i da li želite savete i novosti.",
    href: "/account",
    linkLabel: "Otvori Moj nalog",
    vertical: "dental",
    permissions: [],
    isForProvidersOnly: false,
    isHighlighted: false,
  },
  {
    key: "news.google-calendar",
    publishedOn: "2026-12-16",
    title: "Vaši termini u Google Kalendaru",
    body: "Povežite svoj Google nalog na stranici Kalendar i vaši termini iz Medive pojaviće se i u Google Kalendaru na telefonu.",
    href: "/calendar",
    linkLabel: "Otvori kalendar",
    vertical: "dental",
    permissions: ["appointments.read"],
    isForProvidersOnly: true,
    isHighlighted: true,
  },
  {
    key: "news.quick-patient",
    publishedOn: "2026-12-09",
    title: "Novi pacijent bez prekidanja zakazivanja",
    body: "U formi Novi termin izaberite „Dodaj novog pacijenta“. Dovoljni su ime i telefon, a ostale podatke možete dopuniti kasnije.",
    href: "/appointments/new",
    linkLabel: "Novi termin",
    vertical: "dental",
    permissions: ["appointments.write", "patients.write"],
    isForProvidersOnly: false,
    isHighlighted: false,
  },
];

export interface NewsReader {
  vertical: TenantVertical;
  permissions: ReadonlySet<Permission>;
  isProvider: boolean;
  memberSince: Date;
}

/** News about things this member can use, published after they joined the clinic. */
export function newsFor(reader: NewsReader, items: readonly NewsItem[] = NEWS_ITEMS): NewsItem[] {
  return items.filter((item) =>
    item.vertical === reader.vertical &&
    item.permissions.every((permission) => reader.permissions.has(permission)) &&
    (!item.isForProvidersOnly || reader.isProvider) &&
    reader.memberSince < new Date(`${item.publishedOn}T00:00:00.000Z`));
}

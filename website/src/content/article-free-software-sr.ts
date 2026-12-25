import type { Article } from "./resources";

/**
 * Free dental practice software in Serbia. Competitor facts are the ones in the comparison article (vendors' own
 * websites, checked 21 Dec 2026); Mediva's Free limits follow ../src/server/plans.ts. Update together.
 */
export const FREE_SOFTWARE_ARTICLE_SR: Article = {
  translationKey: "free-software",
  locale: "sr",
  slug: "besplatan-program-za-stomatolosku-ordinaciju",
  status: "published",
  title: "Besplatan program za stomatološku ordinaciju: šta dobijate i gde su granice",
  seoTitle: "Besplatan program za stomatološku ordinaciju: opcije u Srbiji",
  metaDescription: "Koji programi za stomatološke ordinacije u Srbiji su besplatni bez vremenskog ograničenja, šta uključuju, gde su granice i po čemu se razlikuju od probnog perioda.",
  summary: "Tri programa u Srbiji imaju besplatnu verziju bez vremenskog ograničenja. Evo šta uključuju, gde su granice i kada ima smisla preći na plaćeni paket.",
  primaryKeyword: "besplatan program za stomatološku ordinaciju",
  secondaryKeywords: ["besplatan program za stomatologe", "besplatan stomatološki program", "besplatan elektronski karton", "program za stomatologe besplatno"],
  author: "Mediva tim",
  published: "2026-12-21",
  updated: "2026-12-21",
  readingMinutes: 5,
  related: ["software-comparison", "choose-software"],
  feature: "patientRecords",
  body: [
    { type: "p", text: "Besplatan program je dobar način da ordinacija pređe sa sveske ili tabele na elektronski karton bez početnog troška. Ali „besplatno“ ne znači isto kod svakog proizvođača: negde je to trajni besplatni paket sa ograničenjem, a negde samo probni period od 30 dana." },
    { type: "note", text: "Tekst je pripremio tim Medive, jednog od programa sa liste. Podaci o drugim programima su sa njihovih sajtova, provereni 21. decembra 2026." },

    { type: "h2", text: "Kratak odgovor" },
    { type: "p", text: "U Srbiji tri programa za stomatološke ordinacije imaju besplatnu verziju bez vremenskog ograničenja: Mediva Free (do 100 aktivnih pacijenata, jedan stomatolog), Dentaholic (do 100 pacijenata) i Prolom 777 Constant (program za računar, do 1.040 kartona). Ostali programi nude probni period, obično 30 dana, posle kog se plaća pretplata." },

    { type: "h2", text: "Besplatni programi bez vremenskog ograničenja" },
    {
      type: "table",
      head: ["Program", "Ograničenje", "Kako radi", "Posle ograničenja"],
      rows: [
        ["Mediva Free", "Do 100 aktivnih pacijenata, 1 stomatolog, do 2 člana tima, 1 lokacija, 250 MB", "U pregledaču, na računaru, tabletu i telefonu", "Pro: 20 € mesečno ili 220 € godišnje"],
        ["Dentaholic", "Do 100 pacijenata", "Neograničen broj korisnika i uređaja", "Od 300 € godišnje (do 500 pacijenata)"],
        ["Prolom 777 Constant", "Do 1.040 novih kartona", "Program na računaru, radi bez interneta", "Veća izdanja (cena nije objavljena)"],
      ],
      caption: "Prema sajtovima proizvođača, 21. decembra 2026.",
    },

    { type: "h2", text: "Šta je uključeno u Mediva Free" },
    { type: "ul", items: [
      "Kalendar i zakazivanje, uz povezivanje sa Google Kalendarom",
      "Karton pacijenta i anamneza",
      "Odontogram po FDI numeraciji i planovi terapije",
      "Posete i potpisane kliničke beleške",
      "Dokumenti i RTG snimci uz karton",
      "Obrasci za štampu (anamneza, saglasnosti)",
    ] },
    { type: "p", text: "Free ne uključuje AI diktiranje, sajt ordinacije, praćenje pacijenata i naplatu sa izveštajima: to su delovi Pro paketa. Bezbednost je ista u svim paketima: lični nalozi, dozvole po ulozi i evidencija aktivnosti." },

    { type: "h2", text: "Probni period nije isto što i besplatan program" },
    { type: "p", text: "Odonta360, Osmehni.me i Odontoa nude 30 dana besplatnog korišćenja, a Dentio Pro mesec dana pune verzije u većim paketima. To je dobra prilika da program isprobate sa pravim pacijentima, ali posle probnog perioda sledi pretplata. Pre nego što unesete stvarne kartone, proverite šta se dešava sa podacima ako ne nastavite." },

    { type: "h2", text: "Na šta da obratite pažnju" },
    { type: "ul", items: [
      "Šta se dešava kada dostignete ograničenje: da li postojeći kartoni ostaju dostupni?",
      "Da li možete da izvezete svoje podatke ako odete?",
      "Ko sve u ordinaciji može da radi u besplatnoj verziji: recepcija, asistent?",
      "Da li je program na srpskom i da li razume lokalne podatke (JMBG, dinari)?",
      "Da li se podaci čuvaju na računaru (pa brinete o rezervnim kopijama) ili na serveru proizvođača?",
    ] },
    { type: "p", text: "Kod Medive, kada dostignete 100 aktivnih pacijenata, ništa se ne briše: postojeći kartoni ostaju dostupni, a novog pacijenta dodajete kada arhivirate one koji više ne dolaze ili kada pređete na Pro." },

    { type: "h2", text: "Kada se isplati plaćeni paket" },
    { type: "p", text: "Plaćeni paket ima smisla kada imate više od stotinak pacijenata, više stomatologa ili kada vam je potrebno nešto što besplatna verzija nema: AI diktiranje, sajt ordinacije, SMS podsetnici, naplata i izveštaji. Uporedite ukupnu cenu sa vremenom koje tim troši na administraciju." },

    { type: "h2", text: "Česta pitanja" },
    { type: "h3", text: "Da li je Mediva Free stvarno besplatna?" },
    { type: "p", text: "Da, bez roka trajanja i bez platne kartice. Ograničen je broj pacijenata, članova tima, prostor za dokumente i dodatne mogućnosti, a ne vreme korišćenja." },
    { type: "h3", text: "Koji besplatan program radi bez interneta?" },
    { type: "p", text: "Prolom 777 Constant je program za računar koji radi bez interneta, do 1.040 kartona. Mediva radi preko interneta, u pregledaču; za ostale programe način rada proverite kod proizvođača." },
    { type: "h3", text: "Mogu li kasnije da pređem na plaćeni paket bez prepisivanja?" },
    { type: "p", text: "Kod Medive da: prelazak na Pro je jedan zahtev iz aplikacije, a svi podaci ostaju gde jesu. Kod drugih programa proverite uslove kod proizvođača." },
    {
      type: "links",
      title: "Pogledajte Medivu",
      items: [
        { label: "Program za stomatološke ordinacije", href: "/" },
        { label: "Cene i paketi", href: "/pricing" },
        { label: "Isprobajte interaktivni demo", href: "/demo" },
        { label: "Besplatni obrasci za ordinacije", href: "/free-dental-forms" },
      ],
    },
  ],
};

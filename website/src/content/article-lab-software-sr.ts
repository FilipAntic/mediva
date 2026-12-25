import type { Article } from "./resources";

/**
 * Software for microbiology laboratories. Mediva facts follow the laboratory page (messages labPage) and the plan
 * catalog. No other vendors are named: none were checked. Not clinical advice: the laboratory enters R, I or S.
 */
export const LAB_SOFTWARE_ARTICLE_SR: Article = {
  translationKey: "lab-software",
  locale: "sr",
  slug: "program-za-mikrobiolosku-laboratoriju",
  status: "published",
  title: "Program za mikrobiološku laboratoriju: šta treba da pokrije",
  seoTitle: "Program za mikrobiološku laboratoriju: lista za izbor",
  metaDescription: "Šta program za mikrobiološku laboratoriju treba da pokrije: protokoli i numeracija, izolati i antibiogram, PDF nalaz, knjiga protokola, uloge i trag izmena.",
  summary: "Od prijema uzorka do nalaza: šta da proverite kada birate program za privatnu mikrobiološku laboratoriju i šta Mediva za laboratorije pokriva, a šta ne.",
  primaryKeyword: "program za mikrobiološku laboratoriju",
  secondaryKeywords: ["softver za mikrobiološke laboratorije", "program za laboratoriju antibiogram", "knjiga protokola laboratorija", "laboratorijski informacioni sistem mikrobiologija"],
  author: "Mediva tim",
  published: "2026-12-21",
  updated: "2026-12-21",
  readingMinutes: 5,
  related: [],
  body: [
    { type: "p", text: "Mnoge privatne mikrobiološke laboratorije i dalje vode protokole u svesci ili tabeli, a nalaz kucaju posebno. Svako prepisivanje je prilika za grešku. Program za laboratoriju treba da vodi isti protokol od prijema uzorka do nalaza, bez ponovnog unosa." },
    { type: "note", text: "Tekst je pripremio tim Medive, koja ima program za mikrobiološke laboratorije. Ovo nije stručni ni klinički savet: tumačenje i unos rezultata ostaju na laboratoriji." },

    { type: "h2", text: "Kratak odgovor" },
    { type: "p", text: "Program za mikrobiološku laboratoriju treba da pokrije prijem uzorka sa automatskim brojem protokola, unos izolata i antibiograma (R, I, S), PDF nalaz koji se štampa ili šalje e-mailom, knjigu protokola i izveštaje, uloge u timu i trag svake izmene. Mediva za laboratorije pokriva sve to, besplatno do 100 aktivnih pacijenata; Pro paket je 20 € mesečno." },

    { type: "h2", text: "Šta da proverite" },
    { type: "h3", text: "1. Prijem i broj protokola" },
    { type: "p", text: "Broj protokola treba da se dodeli sam, po redu, bez preskakanja i dupliranja, i to posebno za svaku lokaciju i godinu ako radite na više adresa." },
    { type: "h3", text: "2. Izolati i antibiogram" },
    { type: "p", text: "Proverite da li birate bakteriju iz šifarnika, unosite broj kolonija i za svaki antibiotik označavate R, I ili S, i da li možete da dodate svoje antibiotike i isključite one koje ne koristite." },
    { type: "h3", text: "3. Nalaz" },
    { type: "p", text: "Nalaz treba da bude spreman kada su sve analize gotove, sa logom laboratorije, za štampu ili slanje pacijentu e-mailom." },
    { type: "h3", text: "4. Knjiga protokola i izveštaji" },
    { type: "p", text: "Knjiga protokola treba da se vodi sama, sa svim protokolima po redu, i stornirane sa razlogom. Korisni su i izveštaji za period: analize po pacijentima i broj analiza po vrsti, sa izvozom u Excel." },
    { type: "h3", text: "5. Uloge i trag izmena" },
    { type: "p", text: "Laboratorijski tehničar, recepcija i knjigovođa ne treba da vide iste stvari. Protokol ne bi trebalo da može da se obriše: storniranje sa razlogom i istorija ko je šta uradio štite laboratoriju kod svake provere." },
    { type: "h3", text: "6. Cene i šifarnici" },
    { type: "p", text: "Spreman spisak analiza štedi vreme na početku, ali cene treba da budu vaše. Proverite da li ih menjate sami i da li ih druge laboratorije vide." },
    { type: "h3", text: "7. Prelazak sa starog programa" },
    { type: "p", text: "Pitajte da li je moguć prenos postojećih protokola i pacijenata, iz kog formata i ko to radi." },

    { type: "h2", text: "Šta Mediva za laboratorije pokriva, a šta ne" },
    {
      type: "table",
      head: ["Pokriva", "Za sada ne pokriva"],
      rows: [
        ["Bakteriološke i mikološke kulture", "Biohemiju i hematologiju sa referentnim vrednostima"],
        ["Briseve, urinokulturu, koprokulturu i spermokulturu", "Automatski prenos rezultata sa analizatora"],
        ["Izolate sa brojem kolonija i antibiogram (R, I, S)", "Zubotehničke laboratorije"],
        ["PDF nalaz, štampu i slanje e-mailom", "Bar-kod nalepnice za uzorke"],
        ["Knjigu protokola i izvoz u Excel (CSV)", "Izdavanje fiskalnih računa"],
      ],
      phoneLayout: "scroll",
    },
    { type: "p", text: "Mediva ne tumači antibiogram: R, I ili S za svaki antibiotik unosi laboratorija, a Mediva unos čuva i prikazuje na nalazu." },

    { type: "h2", text: "Cene" },
    { type: "ul", items: [
      "Free: 0 €, do 100 aktivnih pacijenata, 2 člana tima, jedna lokacija, do 20 nalaza e-mailom u 24 sata.",
      "Pro: 20 € mesečno (220 € godišnje), bez ograničenja broja pacijenata, sa naplatom i iznosima u izveštajima, do 10 članova tima.",
      "Klinika: po dogovoru, više lokacija i neograničen tim.",
    ] },

    { type: "h2", text: "Česta pitanja" },
    { type: "h3", text: "Da li Mediva radi za biohemijsku laboratoriju?" },
    { type: "p", text: "Za sada ne. Nema referentnih vrednosti ni veze sa analizatorima; namenjena je mikrobiološkim laboratorijama." },
    { type: "h3", text: "Da li je ovo isti program kao za stomatološke ordinacije?" },
    { type: "p", text: "Nalog i bezbednost su isti, a program je drugačiji: laboratorija dobija protokole, antibiogram, nalaze i knjigu protokola, bez odontograma i planova terapije." },
    { type: "h3", text: "Može li da se radi na telefonu?" },
    { type: "p", text: "Da, Mediva radi u pregledaču na računaru, tabletu i telefonu, bez instalacije. Za unos antibiograma preporučujemo računar." },
    {
      type: "links",
      title: "Pogledajte Medivu za laboratorije",
      items: [
        { label: "Mediva za mikrobiološke laboratorije", href: "/solutions/microbiology-laboratories" },
        { label: "Cene i paketi", href: "/pricing" },
        { label: "Kontakt", href: "/contact" },
      ],
    },
  ],
};

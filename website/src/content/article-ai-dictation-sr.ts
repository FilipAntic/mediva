import type { Article } from "./resources";

/**
 * AI dictation for dentists. Mediva facts follow the voice feature page (messages features.items.voiceDocumentation)
 * and the plan catalog (../src/server/plans.ts: AI minutes 0 / 300 / 1000). Other vendors: comparison article
 * (their own websites, checked 21 Dec 2026). Not clinical advice.
 */
export const AI_DICTATION_ARTICLE_SR: Article = {
  translationKey: "ai-dictation",
  locale: "sr",
  slug: "ai-diktiranje-za-stomatologe",
  status: "published",
  title: "AI diktiranje za stomatologe: kako radi i šta da proverite",
  seoTitle: "AI diktiranje za stomatologe na srpskom: kako radi",
  metaDescription: "Kako radi AI diktiranje kliničkih beleški na srpskom, po čemu se razlikuje od AI asistenta, koji programi u Srbiji ga nude i šta da proverite pre uključivanja.",
  summary: "Stomatolog izgovori šta je urađeno, a program napravi nacrt beleške. Evo kako to radi, gde su granice i šta da pitate pre nego što uključite diktiranje.",
  primaryKeyword: "AI diktiranje za stomatologe",
  secondaryKeywords: ["diktiranje kliničkih beleški", "prepoznavanje govora na srpskom", "AI za stomatološku ordinaciju", "glasovno diktiranje nalaza"],
  author: "Mediva tim",
  published: "2026-12-21",
  updated: "2026-12-21",
  readingMinutes: 6,
  related: ["software-comparison", "choose-software"],
  feature: "voiceDocumentation",
  body: [
    { type: "p", text: "Posle intervencije stomatolog obično ili kuca belešku između dva pacijenta ili je piše na kraju dana. AI diktiranje menja taj korak: stomatolog izgovori šta je urađeno, a program od toga napravi uredan nacrt beleške koji on proverava i potpisuje." },
    { type: "note", text: "Tekst je pripremio tim Medive, jednog od programa koji nude AI diktiranje. Podaci o drugim programima su sa njihovih sajtova, provereni 21. decembra 2026." },

    { type: "h2", text: "Kratak odgovor" },
    { type: "p", text: "AI diktiranje pretvara izgovoreni opis posete u tekst, a zatim u strukturisan nacrt beleške (zub, postupak, terapija, kontrola). U Srbiji diktiranje na srpskom navode Mediva (Pro paket, do 300 minuta mesečno), Odonta360 i eStomatolog, a Dentio Pro navodi AI diktiranje bez navedenog jezika. Dijagnozu i terapiju i dalje određuje stomatolog: nacrt ne postaje deo kartona dok ga ne proveri i potpiše." },

    { type: "h2", text: "Kako radi, korak po korak" },
    { type: "ol", items: [
      "Govor: stomatolog pritisne dugme i izgovori šta je urađeno, na računaru ili telefonu.",
      "Transkript: servis za prepoznavanje govora pretvara snimak u tekst na srpskom.",
      "Nacrt: AI raspoređuje izgovoreno u polja beleške, kao što su zub, postupak, terapija i kontrola.",
      "Provera i potpis: stomatolog ispravlja šta treba, dopunjuje i potpisuje. Tek tada beleška ulazi u karton.",
    ] },
    { type: "p", text: "Primer diktata: „zub trideset šest urađeno čišćenje kanala ispiranje i postavljen privremeni lek kontrola za sedam dana“. Iz toga nastaje nacrt sa zubom 36, postupkom, privremenim lekom i kontrolom za sedam dana." },

    { type: "h2", text: "AI diktiranje nije isto što i AI asistent" },
    { type: "p", text: "Neki programi nude AI asistenta koji odgovara na pitanja o pacijentima, terminima ili finansijama. To je korisno, ali ne zamenjuje pisanje beleške. Ako je cilj manje kucanja posle svakog pacijenta, pitajte baš za diktiranje kliničkih beleški." },

    { type: "h2", text: "Šta da proverite pre nego što uključite diktiranje" },
    { type: "ul", items: [
      "Da li radi na srpskom i da li prepoznaje brojeve zuba i rokove izgovorene rečima?",
      "Da li za svako polje nacrta vidite iz kog dela diktata je nastalo? Tako brže uočite grešku.",
      "Da li polje ostaje prazno kada u diktatu nema osnova, umesto da ga AI „dopuni“?",
      "Da li se čuva audio snimak i ko obrađuje glas? Zatražite ugovor o obradi podataka.",
      "Koliko minuta mesečno je uključeno i šta se dešava kada ih potrošite?",
      "Da li je potpisana beleška označena kao nastala uz pomoć AI?",
    ] },

    { type: "h2", text: "Granice" },
    { type: "p", text: "Prepoznavanje govora može da pogreši reč ili broj zuba, naročito uz buku u ordinaciji ili nejasan izgovor. Zato je provera pre potpisa obavezan deo posla, a ne formalnost. Diktiranje ne donosi kliničke odluke: ono samo organizuje ono što je stomatolog izgovorio." },

    { type: "h2", text: "Kako to radi u Medivi" },
    { type: "ul", items: [
      "Diktira se na stranici posete; transkript je na srpskom, latinicom.",
      "Svako polje nacrta prikazuje citat iz diktata, a polje bez osnova ostaje prazno.",
      "Mediva ne čuva audio snimak: obrađuje ga spoljni servis za prepoznavanje govora, prema svojim uslovima. Čuvaju se transkript i nacrt.",
      "Diktiranje je podrazumevano isključeno; uključuje ga vlasnik ordinacije posle potvrde ugovora o obradi podataka.",
      "Potpisana beleška nosi oznaku da je nastala uz pomoć AI.",
      "Uključeno u Pro paket (do 300 minuta mesečno) i paket Klinika (1.000 minuta); Free ga nema.",
    ] },

    { type: "h2", text: "Česta pitanja" },
    { type: "h3", text: "Da li AI piše dijagnozu?" },
    { type: "p", text: "Ne. AI organizuje ono što je stomatolog izgovorio. Dijagnozu i terapiju određuje stomatolog, koji proverava nacrt i potpisuje belešku." },
    { type: "h3", text: "Koji programi u Srbiji imaju AI diktiranje na srpskom?" },
    { type: "p", text: "Prema sajtovima proizvođača (21. decembar 2026): Mediva, Odonta360 i eStomatolog. Dentio Pro navodi AI diktiranje u svim paketima; jezik proverite kod proizvođača." },
    { type: "h3", text: "Koliko košta?" },
    { type: "p", text: "U Medivi je diktiranje deo Pro paketa, koji košta 20 € mesečno ili 220 € godišnje, sa do 300 minuta diktiranja mesečno. Cene drugih programa su u poređenju programa za stomatološke ordinacije." },
    {
      type: "links",
      title: "Pogledajte diktiranje",
      items: [
        { label: "Program za stomatologe sa AI diktiranjem", href: "/" },
        { label: "Simulacija diktiranja u demou", href: "/demo" },
        { label: "Cene i paketi", href: "/pricing" },
      ],
    },
  ],
};

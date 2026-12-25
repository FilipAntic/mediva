import type { Article } from "./resources";

/**
 * Short guide for the search "program za vođenje stomatološke ordinacije": what to check and how to use the program.
 * Legal facts: Zakon o zdravstvenoj dokumentaciji i evidencijama u oblasti zdravstva ("Sl. glasnik RS", 92/2023),
 * art. 10, 15 and 45, read on paragraf.rs on 22 Dec 2026.
 * The longer list of questions is the "choose-software" article. Mediva's Free limit follows ../src/server/plans.ts.
 */
export const PRACTICE_SOFTWARE_GUIDE_SR: Article = {
  translationKey: "practice-software-guide",
  locale: "sr",
  slug: "program-za-vodjenje-stomatoloske-ordinacije",
  status: "published",
  title: "Program za vođenje stomatološke ordinacije: kako izabrati i uvesti pravi",
  seoTitle: "Program za vođenje stomatološke ordinacije – vodič",
  metaDescription: "Kako izabrati program za vođenje stomatološke ordinacije? Saznajte koje funkcije su važne, kako testirati softver i organizovati prelazak.",
  summary: "Šta da proverite pre izbora, kako da testirate program za 15 minuta i kako da ga uvedete u svakodnevni rad.",
  primaryKeyword: "program za vođenje stomatološke ordinacije",
  secondaryKeywords: ["stomatološki softver", "program za ordinaciju", "program za stomatološku ordinaciju"],
  author: "Mediva tim",
  published: "2026-12-22",
  updated: "2026-12-22",
  readingMinutes: 4,
  related: ["software-comparison", "free-software", "data-migration"],
  feature: "clinicAdministration",
  body: [
    { type: "p", text: "Pacijent zove da pomeri termin. Drugi čeka da plati. Treći pita šta ste dogovorili prošli put. Dobar program za vođenje stomatološke ordinacije pomaže da na sve to odgovorite brzo, bez listanja sveski i traženja papira." },
    { type: "p", text: "Problem je što na prezentaciji skoro svaki program izgleda dobro. U ovom vodiču su stvari koje vredi proveriti, kratak test pre izbora i plan za prve nedelje korišćenja." },

    { type: "h2", text: "Pre izbora: zapišite šta vas danas usporava" },
    { type: "p", text: "Ne krećite od liste funkcija. Pitajte tim gde gubi najviše vremena i izdvojite tri najveća problema. Na primer:" },
    { type: "ul", items: [
      "Dva pacijenta su upisana u isto vreme.",
      "Ne zna se ko je platio, a ko duguje.",
      "Pacijenti se ne javljaju na kontrolu, a niko ih ne zove.",
    ] },

    { type: "h2", text: "Koje funkcije su važne u svakodnevnom radu" },
    { type: "h3", text: "Kalendar" },
    { type: "p", text: "Treba da vidite ceo dan na jednom ekranu, po doktoru i po stolici. Proverite šta se desi kada pokušate da zakažete dva pacijenta u isto vreme. Pomeranje termina treba da bude brzo, jer pacijent čeka na telefonu." },
    { type: "h3", text: "Karton pacijenta" },
    { type: "p", text: "Podaci o alergijama, prethodnim posetama, stanju zuba, snimcima i planu terapije treba da budu dostupni iz kartona pacijenta. Dobro pitanje za proveru je: koliko klikova treba da vidim šta je rađeno na zubu 36?" },
    { type: "h3", text: "Naplata i dugovanja" },
    { type: "p", text: "Ako pacijent plaća u tri dela, treba odmah da vidite koliko je platio i koliko je ostalo. Posebno pitajte da li program izdaje fiskalne račune ili samo vodi evidenciju uplata." },
    { type: "h3", text: "Pristup i bezbednost podataka" },
    { type: "p", text: "Najbolje je da svako ima svoj nalog i vidi samo ono što mu treba. Pre nego što unesete podatke pacijenata, proverite sa proizvođačem:" },
    { type: "ul", items: [
      "Gde se podaci čuvaju i ko može da im pristupi?",
      "Da li su podaci šifrovani tokom prenosa i čuvanja?",
      "Ko pravi rezervne kopije i koliko često?",
      "Kako i u kom formatu mogu da preuzmem svoje podatke?",
      "Šta se dešava sa podacima ako prestanem da koristim program?",
    ] },

    { type: "h2", text: "Kako da testirate program za 15 minuta" },
    { type: "p", text: "Tražite pristup u kome sami unosite podatke i prođite kroz jednu običnu posetu. Demo koji se samo razgleda nije dovoljan za ovaj test. Koristite izmišljenog pacijenta, a ne prave podatke." },
    { type: "ol", items: [
      "Dodajte pacijenta i zakažite mu pregled.",
      "Pomerite termin na drugi dan.",
      "Upišite karijes na jednom zubu i napravite plan terapije sa cenom.",
      "Upišite da je pacijent platio polovinu iznosa.",
      "Zakažite kontrolu, pa pronađite koliko je pacijent ostao dužan.",
    ] },
    { type: "p", text: "Neka isti test uradi i osoba sa recepcije, bez vaše pomoći. Zapišite gde je ko zastao. Ako birate između dva programa, uradite isti test u oba." },
    { type: "p", text: "Pre konačne odluke kontaktirajte korisničku podršku. Proverite koliko brzo odgovaraju i da li mogu da vam pomognu kada naiđete na problem. Pitajte i za ukupnu cenu: da li se posebno plaćaju dodatni korisnici, poruke pacijentima ili prenos podataka." },

    { type: "h2", text: "Kako da pređete na novi program bez haosa" },
    { type: "h3", text: "Pre početka: podesite osnovu" },
    { type: "p", text: "Unesite radno vreme, doktore, stolice i cenovnik. Otvorite nalog svakom članu tima." },
    { type: "h3", text: "Prva nedelja: termini i nove posete" },
    { type: "p", text: "Odredite dan prelaska, najbolje kada je raspored lakši. Prenesite već zakazane termine, a zatim nove upisujte samo u program. Od tog dana u program upisujte i svaku novu posetu. Ako uporedo vodite i svesku, brzo više nećete znati koji je raspored tačan." },
    { type: "h3", text: "Naredne nedelje: stari kartoni" },
    { type: "p", text: "Ne morate sve stare kartone da prepišete odjednom. Kada pacijent dođe, prednost dajte podacima koji su važni za nastavak lečenja, na primer alergijama i započetoj terapiji. Prenos preostale dokumentacije organizujte prema potrebama ordinacije i važećim pravilima čuvanja medicinske dokumentacije. Ako imate podatke u starom programu, pitajte da li mogu da se prenesu i proverite nekoliko kartona posle prenosa." },
    { type: "note", text: "Papirne kartone nemojte da bacate samo zato što ste ih uneli u program. Pravila i rokove čuvanja prvo proverite sa pravnikom ili nadležnom institucijom." },

    { type: "h2", text: "Navike koje prave najveću razliku" },
    { type: "p", text: "I najbolji program za vođenje stomatološke ordinacije pomaže samo ako ga ceo tim koristi na isti način. Počnite od ove četiri navike:" },
    { type: "ul", items: [
      "Posetu upišite istog dana, dok se sećate detalja.",
      "Kontrolu dogovorite pre nego što pacijent izađe iz ordinacije.",
      "Usluge zovite isto. Ako jedan doktor piše „plomba“, a drugi „kompozitni ispun“, izveštaji neće biti jasni.",
      "Jednom nedeljno odvojite deset minuta i proverite ko nije došao, ko duguje i koga treba pozvati na kontrolu.",
    ] },
    { type: "p", text: "Posle mesec dana vratite se na tri problema sa početka. Ako su i dalje tu, proverite da li je problem u podešavanjima, u navikama ili u samom programu." },

    { type: "h2", text: "Česta pitanja" },
    { type: "h3", text: "Da li mi treba program ako radim sam?" },
    { type: "p", text: "Da. Zakon o zdravstvenoj dokumentaciji i evidencijama u oblasti zdravstva („Sl. glasnik RS“, br. 92/2023) traži da i privatna praksa dokumentaciju vodi u elektronskom obliku, bez izuzetka za ordinacije sa jednim doktorom. Papir je predviđen samo izuzetno, na primer zbog kvara ili tehničkih smetnji. Ako radite sami, ne treba vam veliki sistem: dovoljan je jednostavan program koji pokriva karton i termine." },
    { type: "h3", text: "Moram li da unesem sve stare kartone pre početka?" },
    { type: "p", text: "Za sam početak rada u programu obično ne. Nove posete od prvog dana upisujte u program, a podatke iz starih kartona dodajte kako pacijenti dolaze. Za prenos cele stare dokumentacije napravite plan i rok." },
    { type: "h3", text: "Šta ako posle nekog vremena želim da promenim program?" },
    { type: "p", text: "Zato izvoz podataka proverite pre kupovine. Tražite primer izvezene datoteke i pogledajte da li sadrži ono što vam je važno: pacijente, posete, planove terapije i dokumente." },

    { type: "h2", text: "Ako želite da isprobate Medivu" },
    { type: "p", text: "Ovaj vodič pripremio je tim Medive. Ako tražite program za vođenje stomatološke ordinacije, možete i Medivu proveriti kroz isti test od 15 minuta. Besplatni paket podržava do 100 aktivnih pacijenata i pokriva sve korake osim uplate i dugovanja, jer su naplata i izveštaji deo plaćenog paketa. Mediva ne izdaje fiskalne račune." },
    { type: "p", text: "Ako prvo želite samo da pogledate kako izgleda, demo sa izmišljenim podacima dostupan je bez registracije." },
    {
      type: "links",
      title: "Pogledajte Medivu",
      items: [
        { label: "Mediva: softver za stomatološke ordinacije", href: "/" },
        { label: "Isprobajte interaktivni demo", href: "/demo" },
        { label: "Cene i paketi", href: "/pricing" },
      ],
    },
  ],
};

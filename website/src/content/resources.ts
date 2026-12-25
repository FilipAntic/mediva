/**
 * Resources (articles). Typed content blocks — no raw HTML is ever rendered.
 * Rules: written for people, no invented statistics, no clinical advice; clinical topics need a named reviewer
 * before `status: "published"`. Drafts are not routed, listed or put in the sitemap.
 */
export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "note"; text: string }
  | { type: "h3"; text: string }
  | TableBlock
  /** Internal links to Mediva pages (paths from the i18n routing table). */
  | { type: "links"; title: string; items: { label: string; href: "/" | "/pricing" | "/solutions/dental-clinics" | "/solutions/microbiology-laboratories" | "/demo" | "/contact" | "/features" | "/free-dental-forms" }[] };

/** On phones rows become cards; "scroll" keeps the table shape (for example when the table shows a document layout). */
export interface TableBlock {
  type: "table";
  head: string[];
  rows: string[][];
  caption?: string;
  phoneLayout?: "cards" | "scroll";
}

import { COMPARISON_ARTICLE_SR } from "./article-comparison-sr";
import { COMPARISON_ARTICLE_EN } from "./article-comparison-en";
import { FREE_SOFTWARE_ARTICLE_SR } from "./article-free-software-sr";
import { AI_DICTATION_ARTICLE_SR } from "./article-ai-dictation-sr";
import { LAB_SOFTWARE_ARTICLE_SR } from "./article-lab-software-sr";
import { OPENING_CLINIC_ARTICLE_SR } from "./article-opening-clinic-sr";
import { PRACTICE_SOFTWARE_GUIDE_SR } from "./article-practice-software-guide-sr";

export interface Article {
  translationKey: string;
  locale: "sr" | "en";
  slug: string;
  status: "draft" | "published";
  title: string;
  seoTitle: string;
  metaDescription: string;
  summary: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  author: string;
  reviewer?: string;
  published: string; // ISO date
  updated: string;
  readingMinutes: number;
  noindex?: boolean;
  related: string[]; // translationKeys
  /** Feature page this article supports (internal linking). */
  feature?: "scheduling" | "followUp" | "dentalChart" | "voiceDocumentation" | "patientRecords" | "financeReports" | "clinicAdministration";
  body: Block[];
}

export const ARTICLES: Article[] = [
  {
    translationKey: "choose-software",
    locale: "sr",
    slug: "kako-izabrati-softver-za-stomatolosku-ordinaciju",
    status: "published",
    title: "Kako izabrati softver za stomatološku ordinaciju",
    seoTitle: "Kako izabrati softver za stomatološku ordinaciju: lista pitanja",
    metaDescription: "Lista pitanja za izbor programa za stomatološku ordinaciju: zakazivanje, karton i odontogram, uloge i privatnost, vlasništvo nad podacima, uvođenje i cena.",
    summary: "Šta da proverite pre nego što izaberete program za ordinaciju — od zakazivanja i kartona do vlasništva nad podacima i podrške.",
    primaryKeyword: "softver za stomatološke ordinacije",
    secondaryKeywords: ["program za stomatologe", "stomatološki karton"],
    author: "Mediva tim",
    published: "2026-11-29",
    updated: "2026-11-29",
    readingMinutes: 6,
    related: ["practice-software-guide", "missed-appointments"],
    feature: "dentalChart",
    body: [
      { type: "p", text: "Program za ordinaciju koristićete svakog dana, verovatno godinama. Zato je izbor važniji od pojedinačne funkcije koja lepo izgleda na prezentaciji. Ova lista pitanja pomaže da uporedite rešenja po onome što vam zaista treba." },
      { type: "h2", text: "1. Krenite od svog radnog dana, ne od liste funkcija" },
      { type: "p", text: "Zapišite kako izgleda tipičan dan: ko zakazuje, ko vodi karton, kako se naplaćuje i kako pozivate pacijente na kontrolu. Dobar program prati taj tok bez prepisivanja istih podataka na više mesta." },
      { type: "ul", items: ["Da li se izvršena usluga automatski pojavljuje na računu pacijenta?", "Da li se iz termina direktno otvara poseta?", "Da li recepcija vidi ko treba da dođe na kontrolu?"] },
      { type: "h2", text: "2. Zakazivanje bez duplih termina" },
      { type: "p", text: "Proverite da li program sprečava da isti doktor ili ista stolica budu zauzeti dva puta, da li radi sa više doktora i lokacija i koliko brzo se pronalazi slobodan termin." },
      { type: "h2", text: "3. Stomatološki karton i odontogram" },
      { type: "ul", items: ["FDI numeracija i nalazi po zubu i površini", "Planovi terapije sa statusom i cenom", "Istorija izmena — šta je, kada i ko promenio", "Snimci i dokumenti uz karton, uz kontrolu pristupa"] },
      { type: "h2", text: "4. Uloge, privatnost i bezbednost" },
      { type: "p", text: "Podaci o zdravlju zahtevaju poseban oprez. Pitajte ko u ordinaciji šta vidi: da li recepcija vidi anamnezu, da li se beleži ko je otvarao karton i gde se podaci čuvaju. Zatražite ugovor o obradi podataka pre nego što unesete stvarne pacijente." },
      { type: "h2", text: "5. Vlasništvo nad podacima i izvoz" },
      { type: "p", text: "Podaci pripadaju ordinaciji. Pre potpisivanja proverite kako se podaci izvoze i šta se dešava ako prestanete da koristite program." },
      { type: "h2", text: "6. Jezik, lokalni zahtevi i podrška" },
      { type: "ul", items: ["Da li je program na srpskom i da li razume lokalne podatke (JMBG, dinari)?", "Kako se program uklapa sa fiskalnom kasom ili ESIR-om?", "Ko vam pomaže pri uvođenju i prenosu postojećih podataka?"] },
      { type: "h2", text: "7. Isprobajte pre odluke" },
      { type: "p", text: "Demo ili probni period vredi više od bilo kog opisa. Prođite kroz jedan stvaran scenario: zakažite pacijenta, otvorite posetu, upišite nalaz i naplatite uslugu." },
      { type: "note", text: "Mediva je jedno od rešenja koje možete uporediti. Interaktivni demo na ovom sajtu prikazuje glavne delove aplikacije sa izmišljenim podacima, bez registracije." },
      { type: "links", title: "Pogledajte Medivu", items: [
        { label: "Mediva: softver za stomatološke ordinacije", href: "/" },
        { label: "Isprobajte demo", href: "/demo" },
      ] },
    ],
  },
  {
    translationKey: "choose-software",
    locale: "en",
    slug: "how-to-choose-dental-practice-management-software",
    status: "published",
    title: "How to choose dental practice management software",
    seoTitle: "How to choose dental practice management software: a checklist",
    metaDescription: "A practical checklist for choosing dental practice software: scheduling, charting and odontogram, roles and privacy, data ownership, onboarding and pricing.",
    summary: "What to check before choosing software for your clinic — from scheduling and charting to data ownership and support.",
    primaryKeyword: "dental practice management software",
    secondaryKeywords: ["dental clinic management software", "dental charting software"],
    author: "Mediva team",
    published: "2026-11-29",
    updated: "2026-11-29",
    readingMinutes: 6,
    related: ["missed-appointments"],
    feature: "dentalChart",
    body: [
      { type: "p", text: "You will use your practice software every day, probably for years. That makes the choice more important than any single feature that looks good in a presentation. This checklist helps you compare options by what you actually need." },
      { type: "h2", text: "1. Start from your working day, not a feature list" },
      { type: "p", text: "Write down a typical day: who books appointments, who keeps the records, how you take payments and how you call patients back for check-ups. Good software follows that flow without retyping the same data in several places." },
      { type: "ul", items: ["Does a performed service automatically appear on the patient's account?", "Can you open a visit directly from the appointment?", "Can the front desk see who is due for a check-up?"] },
      { type: "h2", text: "2. Scheduling without double bookings" },
      { type: "p", text: "Check whether the software prevents the same doctor or chair from being booked twice, whether it supports several doctors and locations, and how quickly you can find a free slot." },
      { type: "h2", text: "3. Dental charting and odontogram" },
      { type: "ul", items: ["FDI numbering and findings per tooth and surface", "Treatment plans with status and price", "Change history — what changed, when and by whom", "X-rays and documents attached to the record, with access control"] },
      { type: "h2", text: "4. Roles, privacy and security" },
      { type: "p", text: "Health data needs special care. Ask who in the clinic can see what: can the front desk see the medical history, is access to records logged, and where is the data stored? Ask for a data processing agreement before entering real patients." },
      { type: "h2", text: "5. Data ownership and export" },
      { type: "p", text: "The data belongs to the clinic. Before signing, check how data is exported and what happens if you stop using the software." },
      { type: "h2", text: "6. Language, local requirements and support" },
      { type: "ul", items: ["Is the software available in your language, and does it handle local data formats?", "How does it work alongside your fiscal cash register or invoicing system?", "Who helps you with onboarding and migrating existing data?"] },
      { type: "h2", text: "7. Try before you decide" },
      { type: "p", text: "A demo or trial is worth more than any description. Walk through one real scenario: book a patient, open a visit, record a finding and charge for the service." },
      { type: "note", text: "Mediva is one of the options you can compare. The interactive demo on this website shows the main parts of the application with fictional data, without registration." },
    ],
  },
  {
    translationKey: "missed-appointments",
    locale: "sr",
    slug: "kako-smanjiti-broj-propustenih-termina",
    status: "published",
    title: "Kako smanjiti broj propuštenih termina",
    seoTitle: "Kako smanjiti broj propuštenih termina u ordinaciji",
    metaDescription: "Koraci za manje propuštenih termina: potvrde i podsetnici uz saglasnost, lako pomeranje termina, praćenje pacijenata koji nisu došli i redovne kontrole.",
    summary: "Propušten termin je izgubljeno vreme stolice i često prekinuta terapija. Evo koraka koji pomažu, bez komplikovanih sistema.",
    primaryKeyword: "propušteni termini",
    secondaryKeywords: ["podsetnici za pacijente", "zakazivanje pacijenata", "praćenje pacijenata"],
    author: "Mediva tim",
    published: "2026-11-29",
    updated: "2026-11-29",
    readingMinutes: 5,
    related: ["choose-software"],
    feature: "followUp",
    body: [
      { type: "p", text: "Svaka ordinacija ima pacijente koji ne dođu na zakazan termin. Neki zaborave, nekima se promene obaveze, a neki odustanu od terapije. Potpuno izbeći propuštene termine nije realno, ali se njihov broj i posledice mogu smanjiti." },
      { type: "h2", text: "1. Potvrdite termin pre dolaska" },
      { type: "p", text: "Kratak poziv ili poruka dan-dva pre termina daje pacijentu priliku da potvrdi ili pomeri termin. Za poruke je potrebna saglasnost pacijenta — evidentirajte je pri prvom dolasku." },
      { type: "h2", text: "2. Olakšajte pomeranje termina" },
      { type: "p", text: "Pacijent koji lako može da pomeri termin ređe jednostavno ne dođe. Recite jasno kako i do kada se termin može pomeriti." },
      { type: "h2", text: "3. Ne zaboravite pacijente koji nisu došli" },
      { type: "p", text: "Najveći gubitak nije sam propušten termin, već pacijent koji posle toga ne zakaže novi — posebno usred terapije. Napravite listu pacijenata koji nisu došli ili su otkazali, a nemaju novi termin, i pozovite ih." },
      { type: "ul", items: ["Prvo pacijente sa započetom terapijom", "Zatim one kojima je doktor odredio kontrolu", "Zabeležite ishod svakog poziva"] },
      { type: "h2", text: "4. Redovne kontrole kao sistem, ne kao sećanje" },
      { type: "p", text: "Ako doktor odredi kontrolu za šest meseci, taj datum treba da postane zadatak, a ne napomena u svesci. Kada pacijent zakaže, zadatak se zatvara." },
      { type: "h2", text: "5. Pratite brojeve" },
      { type: "p", text: "Koliko je termina propušteno ovog meseca i koliko je tih pacijenata ponovo zakazalo? Kada to vidite, lakše je proceniti šta pomaže." },
      { type: "note", text: "U Mediva‑i se propušteni i otkazani termini, kontrole i nezavršene terapije automatski pretvaraju u zadatke za recepciju. Automatsko slanje poruka je u razvoju — danas Mediva priprema nacrt poruke koji šalje zaposleni." },
      { type: "links", title: "Pogledajte Medivu", items: [
        { label: "Mediva, program za stomatologe", href: "/" },
        { label: "Isprobajte demo", href: "/demo" },
      ] },
    ],
  },
  {
    translationKey: "missed-appointments",
    locale: "en",
    slug: "how-to-reduce-missed-dental-appointments",
    status: "published",
    title: "How to reduce missed dental appointments",
    seoTitle: "How to reduce missed dental appointments: practical steps",
    metaDescription: "Practical steps to reduce no-shows: confirmations and reminders with consent, easy rescheduling, following up patients who missed visits and systematic recalls.",
    summary: "A missed appointment means lost chair time and often interrupted treatment. Here are steps that help, without complicated systems.",
    primaryKeyword: "reduce missed dental appointments",
    secondaryKeywords: ["patient recall", "dental appointment reminders", "patient follow-up"],
    author: "Mediva team",
    published: "2026-11-29",
    updated: "2026-11-29",
    readingMinutes: 5,
    related: ["choose-software"],
    feature: "followUp",
    body: [
      { type: "p", text: "Every clinic has patients who don't show up. Some forget, some have a change of plans, and some give up on treatment. Eliminating missed appointments entirely isn't realistic, but you can reduce how often they happen and what they cost you." },
      { type: "h2", text: "1. Confirm before the visit" },
      { type: "p", text: "A short call or message a day or two before gives the patient a chance to confirm or reschedule. Messages require the patient's consent — record it at the first visit." },
      { type: "h2", text: "2. Make rescheduling easy" },
      { type: "p", text: "A patient who can easily move an appointment is less likely to simply not show up. Say clearly how and until when an appointment can be changed." },
      { type: "h2", text: "3. Don't lose patients who missed a visit" },
      { type: "p", text: "The biggest loss is not the missed slot itself but a patient who never books again — especially in the middle of treatment. Keep a list of patients who missed or cancelled and have no new appointment, and call them." },
      { type: "ul", items: ["Start with patients in ongoing treatment", "Then those whose dentist set a check-up", "Record the outcome of every call"] },
      { type: "h2", text: "4. Make recalls a system, not a memory" },
      { type: "p", text: "If the dentist sets a check-up in six months, that date should become a task, not a note in a notebook. When the patient books, the task closes." },
      { type: "h2", text: "5. Track the numbers" },
      { type: "p", text: "How many appointments were missed this month, and how many of those patients rebooked? Once you can see it, it's easier to judge what helps." },
      { type: "note", text: "In Mediva, missed and cancelled appointments, check-ups and unfinished treatment automatically become tasks for the front desk. Automatic message sending is in development — today Mediva drafts the message and a staff member sends it." },
    ],
  },
  {
    translationKey: "data-migration",
    locale: "sr",
    slug: "prelazak-na-novi-program-za-ordinaciju-prenos-podataka",
    status: "published",
    title: "Prelazak na novi program za ordinaciju: kako preneti podatke",
    seoTitle: "Prelazak na novi program za stomatološku ordinaciju: prenos podataka korak po korak",
    metaDescription: "Prelazak sa starog programa ili Excel tabela: šta izvesti, šta proveriti pre prenosa, kako testirati i kako organizovati prve nedelje rada.",
    summary: "Praktičan redosled koraka za prenos pacijenata, termina i salda iz starog programa ili tabela — bez zastoja u radu ordinacije.",
    primaryKeyword: "prelazak na novi program za ordinaciju",
    secondaryKeywords: ["prenos podataka iz starog programa", "migracija podataka pacijenata", "program za stomatologe"],
    author: "Mediva tim",
    published: "2026-11-29",
    updated: "2026-11-29",
    readingMinutes: 6,
    related: ["choose-software", "dental-billing"],
    feature: "patientRecords",
    body: [
      { type: "p", text: "Najveća briga pri promeni programa obično nije novi sistem, već stari podaci: kartoni, zakazani termini i dugovanja pacijenata. Dobar prelazak se planira unapred i radi u fazama, tako da ordinacija ni jednog dana ne ostane bez rasporeda." },
      { type: "h2", text: "1. Utvrdite šta zaista imate" },
      { type: "p", text: "Pre razgovora o prenosu napravite spisak gde se podaci danas nalaze. Često su raspoređeni na više mesta: u programu, u Excel tabelama, u papirnim kartonima i u telefonu recepcije." },
      { type: "ul", items: ["Osnovni podaci pacijenata: ime, kontakt, datum rođenja, broj kartona", "Budući zakazani termini", "Otvorena dugovanja i avansi", "Klinička istorija i nalazi", "Snimci i skenirani dokumenti"] },
      { type: "h2", text: "2. Proverite da li možete da izvezete podatke" },
      { type: "p", text: "Pitajte dobavljača starog programa u kom obliku možete dobiti podatke (na primer CSV ili Excel) i koliko to traje. Podaci pripadaju ordinaciji, ali format izvoza zavisi od programa. Neki podaci, posebno klinička istorija, ponekad se mogu izvesti samo delimično." },
      { type: "h2", text: "3. Odlučite šta se prenosi, a šta ostaje arhiva" },
      { type: "p", text: "Nije uvek potrebno preneti sve. Uobičajeno je da se pacijenti, budući termini i saldo prenesu u novi sistem, a stara klinička istorija ostane dostupna kao arhiva (izvoz ili PDF) dok se novi karton ne popuni kroz nove posete. Ovu odluku donosite zajedno sa stomatolozima." },
      { type: "h2", text: "4. Očistite podatke pre prenosa" },
      { type: "ul", items: ["Spojite duplikate istog pacijenta", "Ujednačite format telefona i datuma", "Označite neaktivne pacijente", "Proverite saldo kod pacijenata sa najvećim dugovanjem"] },
      { type: "h2", text: "5. Testirajte na uzorku" },
      { type: "p", text: "Pre konačnog prenosa uvezite mali uzorak i proverite ga ručno: da li su imena i telefoni ispravni, da li se termini nalaze kod pravog stomatologa i da li se saldo poklapa sa starim programom." },
      { type: "h2", text: "6. Izaberite dan prelaska" },
      { type: "p", text: "Prelazak je najlakši u periodu sa manje termina. Dogovorite datum od kog se novi termini unose samo u novi sistem, uradite završni prenos dan ranije i nekoliko nedelja čuvajte pristup starom programu samo za čitanje." },
      { type: "note", text: "Kod Medive prenos podataka procenjujemo pojedinačno, u zavisnosti od toga koje podatke i u kom formatu ordinacija može da izveze. Ne obećavamo automatski prenos iz svakog programa." },
      { type: "links", title: "Pogledajte Medivu", items: [
        { label: "Program na koji prelazite: Mediva", href: "/" },
        { label: "Isprobajte demo", href: "/demo" },
      ] },
    ],
  },
  {
    translationKey: "dental-billing",
    locale: "sr",
    slug: "kako-organizovati-naplatu-u-stomatoloskoj-ordinaciji",
    status: "published",
    title: "Kako organizovati naplatu u stomatološkoj ordinaciji",
    seoTitle: "Naplata u stomatološkoj ordinaciji: usluge, uplate, dugovanja i izveštaji",
    metaDescription: "Kako povezati izvršene usluge, uplate i dugovanja pacijenata, pratiti nenaplaćeno i pripremiti podatke za knjigovođu — bez ručnog spajanja tabela.",
    summary: "Kako da svaka izvršena usluga postane stavka na računu pacijenta, da dugovanja budu vidljiva na vreme i da knjigovođa dobije uredne podatke.",
    primaryKeyword: "naplata u stomatološkoj ordinaciji",
    secondaryKeywords: ["dugovanja pacijenata", "evidencija uplata ordinacija", "izveštaji za stomatološku ordinaciju"],
    author: "Mediva tim",
    published: "2026-11-29",
    updated: "2026-11-29",
    readingMinutes: 5,
    related: ["missed-appointments", "data-migration"],
    feature: "financeReports",
    body: [
      { type: "p", text: "U mnogim ordinacijama naplata se vodi na nekoliko mesta: usluge u kartonu, uplate na fiskalnoj kasi, dugovanja u svesci ili tabeli. Problem nastaje kada te evidencije ne govore isto. Ovaj tekst opisuje kako da ih povežete." },
      { type: "h2", text: "1. Usluga nastaje u poseti, ne na kasi" },
      { type: "p", text: "Najpouzdaniji izvor je ono što je stomatolog zaista uradio. Kada se izvršena usluga beleži u poseti, ona odmah postaje stavka na računu pacijenta i ne zavisi od toga da li je neko kasnije prepisao." },
      { type: "h2", text: "2. Razdvojite zaduženje i uplatu" },
      { type: "p", text: "Zaduženje je ono što pacijent duguje za uslugu, a uplata je novac koji je primljen. Kada su odvojeni, saldo se uvek može proveriti: zbir zaduženja minus zbir uplata. Tako su vidljivi i avansi i delimična plaćanja." },
      { type: "h2", text: "3. Povežite uplatu sa fiskalnim računom" },
      { type: "p", text: "Fiskalni račun izdaje fiskalna kasa ili ESIR. Korisno je da se uz uplatu u programu upiše broj fiskalnog računa, kako bi se kasnije lako pronašle uplate kod kojih račun nedostaje." },
      { type: "h2", text: "4. Pratite dugovanja po starosti" },
      { type: "ul", items: ["Dugovanja do 30 dana obično su redovna naplata u toku terapije", "Starija dugovanja zahtevaju poziv ili dogovor sa pacijentom", "Neka osoba u timu treba da bude zadužena za praćenje"] },
      { type: "h2", text: "5. Troškovi u istom pregledu" },
      { type: "p", text: "Materijal, laboratorija, zakup i plate čine sliku potpunom. Kada se troškovi unose po kategorijama, mesečni pregled pokazuje odnos naplaćenog i potrošenog, bez spajanja više tabela." },
      { type: "h2", text: "6. Šta pripremiti za knjigovođu" },
      { type: "p", text: "Dogovorite sa knjigovođom koji izvoz mu odgovara, najčešće spisak uplata i troškova za period. Operativni pregled u programu ne zamenjuje zvanično knjigovodstvo." },
      { type: "note", text: "Mediva ne izdaje fiskalne račune. Program beleži usluge, uplate, dugovanja i troškove, omogućava upis broja fiskalnog računa i izvoz uplata i troškova za knjigovođu." },
      { type: "links", title: "Pogledajte Medivu", items: [
        { label: "Program za rad i naplatu u ordinaciji", href: "/" },
        { label: "Isprobajte demo", href: "/demo" },
      ] },
    ],
  },
  {
    translationKey: "treatment-plan-template",
    locale: "sr",
    slug: "plan-terapije-za-pacijenta-sablon",
    status: "published",
    title: "Plan terapije za pacijenta: šta treba da sadrži (sa šablonom)",
    seoTitle: "Plan terapije za pacijenta: šablon i šta treba da sadrži",
    metaDescription: "Šta treba da sadrži plan terapije koji pacijent nosi kući: zubi, intervencije, cene, prioriteti i objašnjenje jednostavnim jezikom. Sa šablonom.",
    summary: "Kako da napravite jasan i pregledan plan terapije koji pacijent razume: šta treba da sadrži, kako da prikažete redosled i troškove, uz šablon koji možete odmah da prilagodite.",
    primaryKeyword: "plan terapije za pacijenta",
    secondaryKeywords: ["šablon plana terapije", "plan lečenja stomatologija", "predračun za stomatološke usluge"],
    author: "Mediva tim",
    published: "2026-12-11",
    updated: "2026-12-11",
    readingMinutes: 6,
    related: ["dental-billing", "choose-software"],
    feature: "dentalChart",
    body: [
      { type: "p", text: "Pacijent tokom pregleda dobija mnogo informacija. Treba da zapamti koji zubi zahtevaju intervencije, šta je planirano, koliko će biti poseta i koliki su troškovi. Nije neobično da deo tih informacija zaboravi čim izađe iz ordinacije." },
      { type: "p", text: "Zato je plan terapije za pacijenta važan deo komunikacije između stomatologa i pacijenta. Kada sve dobije u pisanom obliku, pacijent može ponovo da pročita predloženi plan, razmotri troškove i lakše isplanira naredne posete. Može i da podeli dokument sa članovima porodice pre nego što donese odluku." },
      { type: "p", text: "U nastavku objašnjavamo kako da pripremite plan lečenja u stomatologiji koji je pregledan, razumljiv i koristan tokom celog procesa." },
      { type: "h2", text: "1. Šta treba da sadrži plan terapije za pacijenta?" },
      { type: "p", text: "Dobar plan terapije treba da odgovori na nekoliko jednostavnih pitanja: šta je potrebno uraditi, kojim redosledom i koliko to košta. Zato dokument treba da sadrži:" },
      { type: "ul", items: [
        "Podatke o ordinaciji: naziv, adresu, telefon i logo, ako ga koristite.",
        "Podatke o pacijentu: ime i prezime i datum izdavanja plana.",
        "Objašnjenje predloženog plana: kratak opis razumljiv pacijentu.",
        "Spisak intervencija: zub, površine, naziv usluge i predviđena cena.",
        "Redosled i prioritet: informaciju o tome kojim redom su planirane stavke.",
        "Finansijski pregled: ukupan iznos, a kod terapije koja je već započeta i pregled urađenih i preostalih stavki.",
      ] },
      { type: "p", text: "Na taj način pacijent dobija sve važne informacije na jednom mestu, bez potrebe da pamti detalje razgovora." },
      { type: "h2", text: "2. Objašnjenje pišite jezikom koji pacijent razume" },
      { type: "p", text: "Nazivi stomatoloških intervencija koji su vama svakodnevni pacijentu ne moraju biti jasni. Stručni naziv jeste važan u dokumentaciji, ali sam po sebi ne objašnjava šta određena stavka znači." },
      { type: "p", text: "Uz plan terapije dodajte kratko objašnjenje jednostavnim jezikom. Dve ili tri rečenice obično su dovoljne da pacijent razume šta je obuhvaćeno predlogom." },
      { type: "p", text: "Važno je i da razdvojite dokumentaciju za ordinaciju od dokumenta namenjenog pacijentu. Interne kliničke beleške ostaju u kartonu. Pacijent treba da dobije preglednu verziju plana, sa informacijama koje su mu potrebne da razume predložene usluge i njihove troškove." },
      { type: "h2", text: "3. Prikažite redosled i prioritete" },
      { type: "p", text: "Kada plan terapije sadrži više stavki, pacijentu nije dovoljno da vidi samo njihov spisak. Važno je da razume i predviđeni redosled." },
      { type: "p", text: "Jasno označite prioritet svake stavke, u skladu sa planom koji ste napravili. Tako pacijent može lakše da prati šta je sledeće na redu i da planira vreme i troškove." },
      { type: "p", text: "Za ordinaciju je ovo takođe korisno. Pisani plan olakšava dogovor sa pacijentom i daje zajedničku osnovu za razgovor na narednim posetama." },
      { type: "h2", text: "4. Prikažite cene jasno i bez nejasnoća" },
      { type: "p", text: "Predračun za stomatološke usluge treba da bude pregledan. Pacijent treba da vidi cenu svake pojedinačne stavke, a ne samo konačan iznos. Obratite pažnju na nekoliko detalja:" },
      { type: "ul", items: [
        "Navedite cenu uz svaku planiranu uslugu.",
        "Jasno prikažite ukupan iznos svih stavki.",
        "Razdvojite odložene ili otkazane stavke kako ne bi bile uračunate u aktivni zbir.",
        "Navedite datum izdavanja i napomenu o važenju cena.",
      ] },
      { type: "p", text: "Ako je terapija već započeta, posebno prikažite šta je urađeno, a šta je preostalo. Tako pacijent ima bolji pregled dosadašnjih troškova i iznosa koji ga još očekuje." },
      { type: "h2", text: "5. Šablon plana terapije za pacijenta" },
      { type: "p", text: "U nastavku je jednostavan šablon plana terapije koji možete prekopirati u svoj dokument ili program. Polja u uglastim zagradama zamenite podacima ordinacije i pacijenta." },
      { type: "table", phoneLayout: "scroll", caption: "Primer rasporeda stavki u planu terapije", head: ["#", "Zub", "Intervencija", "Prioritet", "Cena"], rows: [
        ["1", "[npr. 36, površine MO]", "[naziv iz cenovnika]", "Hitno", "[iznos] RSD"],
        ["2", "[zub]", "[naziv iz cenovnika]", "Uobičajeno", "[iznos] RSD"],
        ["3", "Cela usta", "[npr. uklanjanje kamenca]", "Može da sačeka", "[iznos] RSD"],
        ["", "", "", "Ukupno", "[zbir] RSD"],
      ] },
      { type: "p", text: "Ostala polja koja plan treba da sadrži:" },
      { type: "ul", items: [
        "Zaglavlje: [naziv ordinacije], [adresa], [telefon], [logo]",
        "Naziv plana: [npr. Sanacija donje vilice]",
        "Pacijent: [ime i prezime]",
        "Datum: [datum izdavanja]",
        "Objašnjenje: [dve do tri rečenice jednostavnim jezikom]",
        "Napomena: Plan je informativan i može se menjati tokom lečenja, u dogovoru sa doktorom. Cene važe na dan izdavanja.",
      ] },
      { type: "p", text: "Ovaj šablon možete prilagoditi načinu rada svoje ordinacije. Najvažnije je da pacijent lako pronađe informacije o planiranim uslugama, redosledu i troškovima." },
      { type: "h2", text: "6. Plan terapije koji se ažurira tokom lečenja" },
      { type: "p", text: "Jedan od problema sa planovima koji se vode samo na papiru jeste to što brzo zastare. Čim se neka usluga obavi, odloži ili promeni, potrebno je ažurirati dokument i ponovo izračunati iznose." },
      { type: "p", text: "Kada plan terapije vodite u stomatološkom programu, ovaj deo posla može biti jednostavniji. Stavke se povezuju sa obavljenim uslugama, pa nema potrebe da svaki put ručno proveravate šta je završeno i koliko je ostalo." },
      { type: "p", text: "Pacijent tako može da dobije ažuriran pregled plana, dok ordinacija ima jasniju evidenciju o realizaciji dogovorenih stavki." },
      { type: "h3", text: "Kako to funkcioniše u Medivi?" },
      { type: "p", text: "U Medivi se plan terapije pravi direktno iz kartona pacijenta, uz korišćenje stavki iz cenovnika ordinacije. Kada se usluga upiše u posetu, odgovarajuća stavka u planu automatski postaje završena. Zbir urađenih i preostalih stavki računa se automatski." },
      { type: "p", text: "Verziju namenjenu pacijentu možete da odštampate ili sačuvate kao PDF. Dokument sadrži objašnjenje, bez internih beleški iz kartona." },
      { type: "note", text: "Plan terapije dostupan je u besplatnom paketu Medive. Ako želite da se na dokumentu nalazi i logo vaše ordinacije, ta mogućnost je deo Pro paketa." },
      { type: "links", title: "Pogledajte i", items: [
        { label: "Stomatološki program sa planovima terapije", href: "/" },
        { label: "Plan terapije u Word i PDF formatu", href: "/free-dental-forms" },
        { label: "Isprobajte demo", href: "/demo" },
        { label: "Cene paketa", href: "/pricing" },
      ] },
    ],
  },
  COMPARISON_ARTICLE_SR,
  COMPARISON_ARTICLE_EN,
  FREE_SOFTWARE_ARTICLE_SR,
  AI_DICTATION_ARTICLE_SR,
  LAB_SOFTWARE_ARTICLE_SR,
  PRACTICE_SOFTWARE_GUIDE_SR,
  OPENING_CLINIC_ARTICLE_SR,
];

export const publishedArticles = (locale: "sr" | "en") => ARTICLES.filter((a) => a.locale === locale && a.status === "published");
export const articleBySlug = (locale: "sr" | "en", slug: string) =>
  ARTICLES.find((a) => a.locale === locale && a.slug === slug && a.status === "published") ?? null;

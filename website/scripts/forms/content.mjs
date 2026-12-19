/**
 * Text of the free form templates (Serbian). One source for both the Word and the PDF version: after a change run
 * `pnpm forms:build` and commit the files in public/obrasci. Clinical and legal wording needs a dentist's review.
 *
 * Widths in `fields` rows and `table` columns are parts of GRID_COLUMNS and must add up to it.
 */
export const GRID_COLUMNS = 20;

const PATIENT_SIGNATURE = "Potpis pacijenta (roditelja / staratelja)";

const CONSENT_LAW_NOTE =
  "Pre potpisivanja stomatolog usmeno objašnjava dijagnozu, predloženu terapiju, rizike i druge mogućnosti lečenja (član 11. Zakona o pravima pacijenata). Pacijent je dužan da istinito i potpuno obavesti stomatologa o svom zdravstvenom stanju (član 33). Pristanak se može opozvati.";

const PHOTO_CONSENT = [
  { type: "heading", text: "Fotografije (nije uslov za lečenje)" },
  { type: "choices", text: "Saglasan/saglasna sam da se fotografije načinjene pre i posle intervencije, bez otkrivanja mog identiteta, koriste u naučno-stručne svrhe.", options: ["DA", "NE"] },
  { type: "fields", isTall: true, rows: [[["Datum", 6], [PATIENT_SIGNATURE, 14]]] },
];

const healthQuestionnaire = {
  file: "upitnik-za-anamnezu",
  title: "Upitnik o zdravstvenom stanju pacijenta",
  blocks: [
    { type: "fields", rows: [
      [["Prezime", 6], ["Ime", 5], ["Ime jednog roditelja", 5], ["Broj kartona", 4]],
      [["Datum rođenja", 5], ["JMBG", 7], ["Telefon", 8]],
      [["Adresa", 11], ["E-mail", 9]],
    ] },
    { type: "text", text: "Molimo Vas da pažljivo pročitate i iskreno odgovorite na pitanja o Vašem zdravlju. Ovi podaci mogu biti od značaja za plan terapije i tok lečenja. Čuvaju se kao strogo poverljivi i dostupni su isključivo medicinskom osoblju ordinacije." },
    { type: "yesNo", rows: [
      { text: "Da li ste alergični na neke lekove, hranu ili druge supstance?" },
      { detail: "Ako jeste, na koje (npr. penicilin, jod, nikl, lateks)?" },
      { text: "Da li ste lečeni u bolnici u poslednje dve godine ili Vam predstoji operacija?" },
      { text: "Da li uzimate bilo kakve lekove?" },
      { detail: "Ako uzimate, koje?" },
      { text: "Da li ste u poslednjih 5 dana uzimali Aspirin, Cardiopirin, Midol, Andol, Anbol ili Acetisal?" },
      { text: "Da li uzimate antikoagulantne ili antiagregacione lekove (Sintrom, Sincum, Farin, Plavix)?" },
      { text: "Da li ste ikada imali produženo krvarenje?" },
      { text: "Da li se lečite od nekog hematološkog oboljenja (oboljenja krvi)?" },
      { detail: "Ako se lečite, od kojeg?" },
      { text: "Da li ste nekada gubili svest?" },
      { group: "Da li ste ikada imali ili imate:" },
      { text: "povišen ili snižen krvni pritisak", isIndented: true },
      { text: "infarkt miokarda (srčani udar) ili anginu pektoris", isIndented: true },
      { text: "infarkt mozga (moždani udar, šlog)", isIndented: true },
      { text: "oštećene srčane zaliske", isIndented: true },
      { text: "ugrađene veštačke zaliske", isIndented: true },
      { text: "ugrađen pejsmejker", isIndented: true },
      { text: "bronhijalnu astmu ili neko drugo oboljenje disajnih puteva", isIndented: true },
      { text: "reumatsku groznicu ili neko drugo autoimuno oboljenje", isIndented: true },
      { text: "epilepsiju", isIndented: true },
      { text: "tuberkulozu pluća", isIndented: true },
      { text: "povišen šećer u krvi (dijabetes)", isIndented: true },
      { text: "hipertireozu (pojačanu funkciju štitne žlezde)", isIndented: true },
      { text: "neko drugo endokrino oboljenje (oboljenje žlezda)", isIndented: true },
      { text: "osteoporozu ili ste uzimali lekove iz grupe bisfosfonata", isIndented: true },
      { text: "neko maligno oboljenje (rak)", isIndented: true },
      { text: "čir na želucu ili dvanaestopalačnom crevu", isIndented: true },
      { text: "oboljenje bubrega", isIndented: true },
      { text: "oboljenje jetre", isIndented: true },
      { text: "virusni hepatitis B ili C", isIndented: true },
      { text: "HIV i/ili AIDS", isIndented: true },
      { text: "neko drugo infektivno oboljenje", isIndented: true },
      { text: "neko drugo oboljenje koje nije navedeno", isIndented: true },
      { detail: "Ako ste nešto od navedenog označili sa DA, opišite ukratko:" },
      { text: "Da li ste u drugom stanju?" },
      { text: "Da li dojite?" },
      { text: "Da li škrgućete zubima ili ih stiskate noću (bruksizam)?" },
      { text: "Da li često ili u većoj meri konzumirate alkoholna pića?" },
      { text: "Da li pušite?" },
      { detail: "Ako pušite, koliko cigareta dnevno?" },
      { text: "Da li uzimate narkotike bilo koje vrste?" },
    ] },
    { type: "text", text: "Izjavljujem da su navedeni odgovori potpuni i istiniti i da ću stomatologa obavestiti o svakoj promeni zdravstvenog stanja.", isStrong: true },
    { type: "fields", isTall: true, rows: [[["Datum", 4], [PATIENT_SIGNATURE, 9], ["Potpis stomatologa", 7]]] },
  ],
};

const treatmentConsent = {
  file: "saglasnost-za-intervenciju",
  title: "Informisana saglasnost na stomatološku terapiju",
  blocks: [
    { type: "fields", rows: [
      [["Ime i prezime pacijenta", 12], ["Datum rođenja", 8]],
      [["Stomatolog", 12], ["Broj kartona", 8]],
      [["Dijagnoza i predložena terapija (zub, intervencija)", 20]],
      [["Druge mogućnosti lečenja o kojima smo razgovarali", 20]],
    ] },
    { type: "text", text: "Stomatolog označava delove koji se odnose na predloženu terapiju. Saglasnost važi samo za označene delove." },
    { type: "checkItems", items: [
      ["Lekovi i medicinska sredstva", "Razumem da antibiotici, anestezija i druga medicinska sredstva mogu izazvati alergijske reakcije i prouzrokovati oticanje, gušenje, crvenilo, svrab i povraćanje, kao i anafilaktički šok."],
      ["Promene u planu terapije", "Razumem da tokom lečenja može doći do promene plana terapije zbog stanja zuba i okolnog tkiva koje nije bilo moguće otkriti tokom prvog pregleda (npr. lečenje zuba kao priprema za protetsku rehabilitaciju). Stomatolog će mi objasniti svaku promenu i njen trošak i zatražiti moju saglasnost pre nego što je sprovede, osim kada je mera neodložno potrebna."],
      ["Ispuni (plombe)", "Razumem da sa plombama moram više da vodim računa dok žvaćem, kako se ne bi oštetile. Nekada je potrebno postaviti veću plombu od prvobitno planirane zbog većeg oštećenja zuba. Zub nakon postavljanja nove plombe može biti osetljiv na hladno, toplo, kiselo, dodir i druge nadražaje, čak i duže vreme. U retkim slučajevima može se javiti preosetljivost na neki sastojak plombe, koja može da prouzrokuje odumiranje živca, pa je tada neophodno dodatno lečenje zuba."],
      ["Lečenje zuba", "Razumem da nema garancije da će zub lečenjem biti spašen i da mogu da se pojave komplikacije (bol, otok i druge). Materijal kojim se puni koren zuba ponekad može proći kroz njegov vrh, što ne utiče uvek na uspešnost terapije. Instrumenti kojima se leči koren zuba (endodontske igle) veoma su tanki i može doći do njihovog preloma u kanalu korena. Nekada je potrebna i dodatna hirurška intervencija na korenu (npr. resekcija). Zub ipak može biti izgubljen, uprkos svim pokušajima da se spasi."],
      ["Vađenje zuba i hirurške intervencije", "Razumem da moje stanje zahteva vađenje zuba ili određenu hiruršku intervenciju (resekciju korena, vađenje impaktiranog zuba, cistektomiju, inciziju, sinus lift i drugo), navedenu u predloženoj terapiji, i saglasan/saglasna sam da se ona izvrši. Vađenje zuba ne otklanja uvek i u potpunosti infekciju, ako ona postoji, pa će možda biti neophodno dalje lečenje. Razumem rizike koji, između ostalog, uključuju: bol i nelagodnost, otok, krvarenje, krvni podliv, infekciju, utrnulost brade, usne, obraza, desni, zuba ili jezika, koja izuzetno retko može biti i trajna, oštećenje okolnih zuba i tkiva, otvaranje sinusne šupljine i prelom vilice. U ovim slučajevima može biti neophodna pomoć specijaliste, uz dodatne troškove. Razumem da ne postoji garancija za uspeh takvih intervencija."],
      ["Fiksne nadoknade (fasete, krune, mostovi i zaštitne krune)", "Razumem da nekada nije moguće potpuno uskladiti boju veštačkih zuba sa bojom prirodnih i da će možda biti neophodne zaštitne (privremene) krune. Pre definitivnog cementiranja imaću priliku da utičem na boju, oblik i veličinu novih zuba. Kompozitne fasete i krune sklone su prebojavanju."],
      ["Pokretne nadoknade (proteze)", "Razumem da nošenje proteza nije uvek lako. Rane, otežan govor i žvakanje najčešći su problemi. Postavljanje imedijatnih proteza, odmah nakon vađenja zuba, može biti bolno, a one mogu zahtevati nekoliko podlaganja i korekcija u prvih godinu dana. Nakon nekog vremena možda će biti neophodna i definitivna proteza, što nije uključeno u cenu imedijatne. Na predaju proteze dolazim u zakazanom terminu, jer je odlaganje može učiniti neadekvatnom zbog promena na tkivima. Na probi ću imati priliku da utičem na boju, oblik i veličinu zuba."],
      ["Ortodontska terapija", "Razumem da moram redovno dolaziti na zakazane kontrole zbog korekcije mobilnih ili fiksnih ortodontskih aparata, jer to utiče na uspeh i dužinu terapije. Objašnjeno mi je da moram pravilno održavati oralnu higijenu. Nakon skidanja fiksnog aparata sledi period retencije, tokom kojeg se nose retineri (splint aparat, folije)."],
      ["Parodontalna terapija", "Razumem da imam oboljenje uzrokovano infekcijom desni i vilične kosti, koje dovodi do gubitka kosti i samog zuba. Objašnjene su mi mogućnosti lečenja (uklanjanje mekih i čvrstih naslaga, duboka kiretaža džepova, korišćenje lasera, hirurška terapija – režanj operacija uz dodavanje veštačke kosti i membrana i drugo). Razumem da terapija u nekim slučajevima može biti neuspešna, što dovodi do gubitka (vađenja) zuba."],
    ] },
    { type: "text", text: "Dolaziću na redovne kontrole koje zakaže stomatolog, najmanje jednom godišnje, jer se u suprotnom ugrožavaju uspeh i dugotrajnost terapije. U slučaju bilo kakve komplikacije obratiću se stomatologu koji je terapiju obavio." },
    { type: "text", text: CONSENT_LAW_NOTE },
    { type: "text", text: "Pročitao/pročitala sam tekst, imao/imala sam priliku da postavim pitanja i saglasan/saglasna sam sa predloženom terapijom.", isStrong: true },
    { type: "fields", isTall: true, rows: [[["Datum", 4], [PATIENT_SIGNATURE, 9], ["Potpis stomatologa", 7]]] },
    ...PHOTO_CONSENT,
  ],
};

const implantConsent = {
  file: "saglasnost-za-ugradnju-implantata",
  title: "Informisana saglasnost za ugradnju implantata",
  blocks: [
    { type: "fields", rows: [
      [["Ime i prezime pacijenta", 12], ["Datum rođenja", 8]],
      [["Stomatolog", 12], ["Broj kartona", 8]],
      [["Broj, položaj i tip implantata", 20]],
      [["Druge mogućnosti lečenja o kojima smo razgovarali", 20]],
    ] },
    { type: "text", text: "Poštovani, na osnovu kliničkog i rendgenskog pregleda ustanovljeno je da bi Vam usađivanje jednog ili više veštačkih korenova zuba (implantata) u vilicu vratilo ili poboljšalo funkciju žvakanja. Ovim zahvatom može se postići i estetsko poboljšanje. Implantati služe za fiksiranje zubne nadoknade (krunice, mosta, proteze)." },
    { type: "heading", text: "Implantat" },
    { type: "text", text: "Implantat je napravljen od titanijuma, metala koji tkivo dobro podnosi. Prihvatanje implantata zavisi od individualnih faktora, tako da apsolutna garancija ne postoji. Tip implantata određuje se nakon detaljnih analiza." },
    { type: "heading", text: "Operativni zahvat" },
    { type: "text", text: "U lokalnoj anesteziji odižu se desni u predelu predviđenom za usađivanje, oslobađa se kost i posebnim borerima, uz mali broj obrtaja i obilno hlađenje, pravi se mesto za implantat. Po usađivanju implantata desni se ušivaju. Posle intervencije mogu se javiti prolazan otok i bol. U izuzetno retkim slučajevima, uprkos detaljnim analizama, tek u toku intervencije može se ustanoviti da je struktura kosti neodgovarajuća i tada se odustaje od implantacije." },
    { type: "heading", text: "Prihvatanje implantata" },
    { type: "text", text: "Srastanje klasičnog implantata oblika šrafa sa viličnom kosti traje 6–12 nedelja. Za to vreme implantat se ne sme opterećivati zubnom nadoknadom, niti se sme žvakati u tom predelu. Mora se voditi računa o higijeni usta i zuba, posebno predela implantata. Kod implantata koji se odmah opterećuju, fiksna zubna nadoknada izrađuje se odmah, a najkasnije do desetak dana od operacije." },
    { type: "heading", text: "Moguće komplikacije" },
    { type: "bullets", items: [
      "Nijedan lekar ne može garantovati uspeh bez ikakvog rizika. Infekcije se mogu javiti, ali veoma retko.",
      "Prilikom usađivanja u gornju vilicu može doći do otvaranja nosne ili gornjovilične šupljine. Implantat i tada najčešće zarasta bez štetnih posledica.",
      "Pri usađivanju u bočni predeo donje vilice veoma retko može doći do povrede živca. Tada se javlja prolazna utrnulost, koja izuzetno retko može biti i trajna, ali ne dovodi do poremećaja pokretljivosti donje usne.",
      "Pojedini implantati mogu da se ne prime u potpunosti i da se rasklimaju. Tada se moraju ukloniti, a kasnije se mogu nadoknaditi novim.",
    ] },
    { type: "heading", text: "Prognoza" },
    { type: "text", text: "Najvažniji preduslov za uspeh implantacije je održavanje higijene usta i zuba. Potrebno je, ako je moguće, posle svakog obroka oprati zube, a posebno deo oko implantata. U suprotnom se stvaraju naslage koje dovode do zapaljenja tkiva oko implantata i njegovog labavljenja. Neophodno je pridržavati se postoperativnih saveta i dolaziti na kontrole." },
    { type: "text", text: CONSENT_LAW_NOTE },
    { type: "text", text: "Sva meni poznata oboljenja naveo/navela sam stomatologu. Upoznat/upoznata sam sa mogućim rizicima, imao/imala sam priliku da postavim pitanja i saglasan/saglasna sam sa predloženim zahvatom.", isStrong: true },
    { type: "fields", isTall: true, rows: [[["Datum", 4], [PATIENT_SIGNATURE, 9], ["Potpis stomatologa", 7]]] },
    ...PHOTO_CONSENT,
  ],
};

const postoperativeInstructions = {
  file: "postoperativno-uputstvo",
  title: "Uputstvo za pacijente posle operacije",
  blocks: [
    { type: "fields", rows: [[["Ime i prezime pacijenta", 9], ["Intervencija i datum", 11]]] },
    { type: "heading", text: "Šta treba da radite" },
    { type: "bullets", items: [
      "Stavljajte hladne obloge spolja na obraz ili usnu u predelu operisanog zuba ili vilice što češće u prvih 24–48 sati, kako bi se smanjio otok, koji je najveći 2. i 3. dana. Koristite krpu ili mali peškir natopljen hladnom vodom iz frižidera, ili led u kesi umotan u peškir: 10 minuta držite, 20 minuta pauza. Hladnim oblogama ne smete napraviti smrzotine na koži.",
      "Redovno uzimajte antibiotsku terapiju ako Vam je lekar propisao.",
      "Lekove protiv bolova koristite po potrebi, po savetu lekara.",
      "Hrana treba da bude kašasta ili mekana, bez semenki, koštica i ljuski. Ljuto, kiselo i slano mogu izazvati prolaznu nelagodnost ili bol.",
      "Redovno perite zube, a pastu blago isperite iz usta, bez mućkanja. Dok rana potpuno ne zaraste, koristite hiruršku ili ultra soft četkicu i pastu bez abrazivnih sastojaka.",
      "Spavajte sa glavom okrenutom na stranu suprotnu od operisane. U zavisnosti od intervencije, savetuje se mirovanje ili uzdržavanje od intenzivnih fizičkih aktivnosti.",
    ] },
    { type: "heading", text: "Šta ne smete" },
    { type: "bullets", items: [
      "Jesti ni piti ništa vruće najmanje 48 sati nakon intervencije.",
      "Ispirati i mućkati usta, osim ako Vam lekar nije drugačije savetovao.",
      "„Isisavati“ ranu, niti je dodirivati jezikom.",
      "Pušiti i piti žestoka alkoholna pića do potpunog zarastanja rane.",
      "Koristiti preparate sa acetilsalicilnom kiselinom protiv bolova (Aspirin, Acetisal, Andol, Anbol, Midol). Ako koristite antikoagulantnu ili antiagregacionu terapiju (npr. Cardiopirin), konsultujte se sa lekarom.",
    ] },
    { type: "heading", text: "Šta je uobičajeno" },
    { type: "bullets", items: [
      "Sukrvica u ustima ili na jastuku posle spavanja i blago povišena temperatura u prvih 24–48 sati.",
      "Otežano otvaranje usta (trizmus), najčešće 12–24 sata posle intervencije ili anestezije. Polako otvarajte usta, malo preko granice bola, zadržite 30 sekundi i polako zatvorite, pa napravite pauzu od 30 sekundi. Vežbajte 10 minuta, 3 puta dnevno.",
      "Retko: modrice na koži u predelu operisane regije, koje mogu da se šire i slivaju.",
      "Veoma retko: prolazna utrnulost, većinom u predelu donje usne, brade ili jezika, koja traje od nekoliko dana do nekoliko meseci.",
    ] },
    { type: "heading", text: "Ako je operisana ili otvorena sinusna šupljina" },
    { type: "text", text: "Lekar će Vam reći da li se ovo odnosi na Vas. Ne smete da izduvavate nos (sadržaj pasivno obrišite maramicom), naduvavate obraze ili balone, svirate duvačke instrumente, ronite, plivate, pušite, pijete na slamku, niti da zadržavate kijanje. Kijajte otvorenih usta i nosa." },
    { type: "heading", text: "Obavezno se javite lekaru" },
    { type: "bullets", items: [
      "Ako imate intenzivnije produženo krvarenje, temperaturu od 39 °C ili višu, izuzetno veliki otok ili uopšte ne možete da otvorite usta.",
      "Ako se 2–3 dana posle vađenja zuba javi umeren do jak, dugotrajan, tup bol (alveolitis).",
    ] },
    { type: "fields", rows: [[["Telefon ordinacije za hitne slučajeve", 10], ["Termin kontrole", 10]]] },
  ],
};

const treatmentPlan = {
  file: "plan-terapije",
  title: "Plan terapije i finansijski pregled",
  blocks: [
    { type: "fields", rows: [
      [["Ime i prezime pacijenta", 12], ["Broj kartona", 8]],
      [["Stomatolog", 12], ["Datum izdavanja", 8]],
      [["Naziv plana (npr. sanacija donje vilice)", 20]],
    ] },
    { type: "fields", isTall: true, rows: [[["Objašnjenje za pacijenta (dve do tri rečenice jednostavnim jezikom)", 20]]] },
    { type: "heading", text: "Planirane intervencije" },
    { type: "table", columns: [["#", 1], ["Zub / površine", 3], ["Intervencija", 8], ["Prioritet*", 3], ["Cena (RSD)", 3], ["Urađeno", 2]], emptyRows: 8 },
    { type: "text", text: "* Prioritet: H – hitno, U – uobičajeno, M – može da sačeka." },
    { type: "heading", text: "Finansijski pregled" },
    { type: "fields", rows: [[["Ukupno (RSD)", 5], ["Popust (RSD)", 5], ["Za plaćanje (RSD)", 5], ["Cene važe do", 5]]] },
    { type: "table", columns: [["Datum", 4], ["Uplaćeno (RSD)", 5], ["Preostalo (RSD)", 5], ["Napomena", 6]], emptyRows: 3 },
    { type: "text", text: "Plan je informativan i može se menjati tokom lečenja, u dogovoru sa stomatologom. O svakoj promeni plana i cene pacijent se obaveštava unapred. Ovaj dokument nije fiskalni račun." },
    { type: "fields", isTall: true, rows: [[["Datum", 4], [PATIENT_SIGNATURE, 9], ["Potpis stomatologa", 7]]] },
  ],
};

export const FORMS = [healthQuestionnaire, treatmentConsent, implantConsent, postoperativeInstructions, treatmentPlan];

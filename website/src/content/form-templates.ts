/**
 * Free form templates for dental practices (Serbian only, like the articles: the forms themselves are in Serbian).
 * The files are built by scripts/forms (pnpm forms:build). The clinic app links to the same files: a new or renamed
 * form must also change in ../src/lib/form-templates.ts (checked by the app's tests).
 */
export const FORM_TEMPLATES_PATHNAME = "/free-dental-forms" as const;
export const FORM_TEMPLATES_DIRECTORY = "/obrasci";
export const FORM_TEMPLATES_ZIP = `${FORM_TEMPLATES_DIRECTORY}/mediva-stomatoloski-obrasci.zip`;

export type FormFormat = "docx" | "pdf";

export interface FormTemplate {
  /** File name without extension; also the form's name in analytics events. */
  file: string;
  title: string;
  description: string;
  pageCount: number;
  /** How the same thing works in Mediva. Only what the app really does. */
  inMediva: string;
}

export const formTemplateHref = (file: string, format: FormFormat) => `${FORM_TEMPLATES_DIRECTORY}/${file}.${format}`;

/** Size of the preview images in pixels (A4), as made by scripts/forms/pdf-to-images.swift. */
export const FORM_PREVIEW_SIZE = { width: 1240, height: 1754 } as const;

/** One image per page, in page order. */
export const formPreviewImages = ({ file, pageCount }: Pick<FormTemplate, "file" | "pageCount">) =>
  Array.from({ length: pageCount }, (_, index) => `${FORM_TEMPLATES_DIRECTORY}/pregled/${file}-${index + 1}.png`);

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    file: "upitnik-za-anamnezu",
    title: "Upitnik za anamnezu",
    description: "Alergije, lekovi, hronična oboljenja i navike, uz DA/NE odgovore i potpis pacijenta. Za prvi dolazak i periodičnu proveru.",
    pageCount: 2,
    inMediva: "U Medivi je anamneza deo kartona pacijenta",
  },
  {
    file: "saglasnost-za-intervenciju",
    title: "Informisana saglasnost pacijenta za intervenciju",
    description: "Rizici po vrsti terapije: ispuni, lečenje i vađenje zuba, krune, proteze, ortodoncija i parodontologija. Označite samo ono što se odnosi na pacijenta.",
    pageCount: 2,
    inMediva: "U Medivi potpisanu saglasnost čuvate uz karton",
  },
  {
    file: "plan-terapije",
    title: "Plan terapije i finansijski pregled",
    description: "Tabela intervencija sa zubom, prioritetom i cenom, ukupan iznos, evidencija uplata i potpisi.",
    pageCount: 1,
    inMediva: "U Medivi plan terapije pravite iz kartona i cenovnika",
  },
  {
    file: "saglasnost-za-ugradnju-implantata",
    title: "Saglasnost za ugradnju implantata",
    description: "Objašnjenje zahvata, perioda zarastanja i mogućih komplikacija, sa potpisom pacijenta i stomatologa.",
    pageCount: 2,
    inMediva: "U Medivi potpisanu saglasnost čuvate uz karton",
  },
  {
    file: "postoperativno-uputstvo",
    title: "Postoperativno uputstvo za pacijente",
    description: "Šta pacijent treba da radi posle oralnohirurške intervencije, šta da izbegava i kada da se javi ordinaciji.",
    pageCount: 1,
    inMediva: "U Medivi kontrolu zakazujete iz kartona pacijenta",
  },
];

export const FORM_TEMPLATES_PAGE = {
  name: "Besplatni obrasci",
  meta: {
    title: "Besplatni obrasci za stomatološke ordinacije (Saglasnost, Anamneza, Plan terapije)",
    description: "Preuzmite gotove šablone za stomatološku praksu u Word i PDF formatu: informisani pristanak pacijenta, upitnik za anamnezu i plan terapije. Spremni za štampu ili digitalno popunjavanje.",
  },
  hero: {
    title: "Besplatni obrasci za stomatološke ordinacije",
    lead: "Uredna dokumentacija, spremna za štampu ili izmenu u Wordu. Preuzimate odmah, bez registracije i bez kartice.",
    downloadAll: "Preuzmite sve u jednom ZIP paketu",
    browse: "Pogledajte pojedinačne obrasce",
  },
  list: {
    title: "Pojedinačni obrasci",
    lead: "Pogledajte obrazac pre preuzimanja. Word verziju prilagodite svojoj ordinaciji, a PDF odmah odštampajte. Svaki obrazac ima mesto za podatke ordinacije, pečat i potpise.",
    demoLink: "Pogledajte demo",
  },
  preview: { open: "Pogledajte", close: "Zatvorite pregled" },
  bridge: {
    title: "Dosta vam je štampanja, skeniranja i traženja kartona po registratorima?",
    body: "U Medivi su anamneza, odontogram, plan terapije i dokumenti na jednom mestu, u kartonu pacijenta. Plan terapije pravite sa stavkama iz svog cenovnika, a kada upišete urađenu uslugu, plan se sam ažurira. Potpisanu saglasnost dodajete uz karton.",
    demo: "Pogledajte kako izgleda digitalno",
    start: "Probajte besplatno",
  },
  faqTitle: "Česta pitanja",
  faq: [
    { q: "Kako da dodam logo i podatke svoje ordinacije?", a: "Otvorite Word verziju i u zaglavlje upišite naziv, adresu i telefon, a u polje levo ubacite logo. Sačuvajte taj fajl kao svoj šablon. Ako štampate PDF, u isto polje možete staviti pečat ordinacije." },
    { q: "Da li smem da koristim obrasce u svom svakodnevnom radu?", a: "Da. Obrasce možete besplatno da koristite, menjate i štampate za potrebe svoje ordinacije, bez ograničenja broja pacijenata. Nije dozvoljeno da ih prodajete ili objavljujete kao svoj proizvod." },
    { q: "Da li su obrasci pravno i medicinski dovoljni za moju ordinaciju?", a: "Obrasci su polazna osnova i ne zamenjuju pravni ni stručni savet. Pre upotrebe ih prilagodite svojim uslugama i proverite sa pravnikom. Potpis na obrascu ne zamenjuje razgovor: pacijentu pre intervencije treba usmeno objasniti predloženu terapiju, rizike i druge mogućnosti." },
  ],
};

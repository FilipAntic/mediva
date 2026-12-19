/**
 * Blank forms that clinics print or adapt. The files live only on the public website (website/public/obrasci), so they
 * change in one place; the names must match website/src/content/form-templates.ts (tests/unit/form-templates.test.ts).
 */
const PUBLIC_WEBSITE_URL = "https://www.mediva.rs";
const FORMS_DIRECTORY = "/obrasci";

export interface FormTemplate {
  file: string;
  title: string;
  description: string;
}

export interface FormTemplateLinks extends FormTemplate {
  pdfUrl: string;
  wordUrl: string;
}

export const FORM_TEMPLATES: readonly FormTemplate[] = [
  { file: "upitnik-za-anamnezu", title: "Upitnik za anamnezu", description: "Alergije, lekovi, hronična oboljenja i navike, sa potpisom pacijenta. 2 strane." },
  { file: "saglasnost-za-intervenciju", title: "Informisana saglasnost za intervenciju", description: "Rizici po vrsti terapije; označite delove koji se odnose na pacijenta. 2 strane." },
  { file: "plan-terapije", title: "Plan terapije i finansijski pregled", description: "Prazna tabela za ručno popunjavanje. Plan iz kartona štampate na kartici Plan terapije. 1 strana." },
  { file: "saglasnost-za-ugradnju-implantata", title: "Saglasnost za ugradnju implantata", description: "Zahvat, zarastanje i moguće komplikacije, sa potpisima. 2 strane." },
  { file: "postoperativno-uputstvo", title: "Postoperativno uputstvo", description: "Uputstvo koje pacijent nosi kući posle oralnohirurške intervencije. 1 strana." },
];

/** `websiteUrl` is the configured website address; without it the public one is used, the files are the same. */
export function formTemplateLinks(websiteUrl: string | null): FormTemplateLinks[] {
  const directoryUrl = `${websiteUrl ?? PUBLIC_WEBSITE_URL}${FORMS_DIRECTORY}`;
  return FORM_TEMPLATES.map((form) => ({ ...form, pdfUrl: `${directoryUrl}/${form.file}.pdf`, wordUrl: `${directoryUrl}/${form.file}.docx` }));
}

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FORM_TEMPLATES, formTemplateLinks } from "@/lib/form-templates";

const WEBSITE_FORMS_DIR = join(__dirname, "../../website/public/obrasci");

describe("form templates", () => {
  it("lists every form published on the website, and only those", () => {
    const published = readdirSync(WEBSITE_FORMS_DIR).filter((name) => name.endsWith(".pdf")).map((name) => name.replace(".pdf", ""));

    expect(FORM_TEMPLATES.map((form) => form.file).sort()).toEqual(published.sort());
  });

  it("has a Word version for every form", () => {
    expect(FORM_TEMPLATES.filter((form) => !existsSync(join(WEBSITE_FORMS_DIR, `${form.file}.docx`)))).toEqual([]);
  });

  it("links to the configured website", () => {
    const [first] = formTemplateLinks("http://localhost:3200");

    expect(first.pdfUrl).toBe("http://localhost:3200/obrasci/upitnik-za-anamnezu.pdf");
    expect(first.wordUrl).toBe("http://localhost:3200/obrasci/upitnik-za-anamnezu.docx");
  });

  it("links to the public website when none is configured", () => {
    expect(formTemplateLinks(null)[0].pdfUrl).toBe("https://www.mediva.rs/obrasci/upitnik-za-anamnezu.pdf");
  });
});

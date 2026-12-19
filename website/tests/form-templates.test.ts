import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FORM_TEMPLATES, FORM_TEMPLATES_PAGE, FORM_TEMPLATES_PATHNAME, FORM_TEMPLATES_ZIP, formPreviewImages, formTemplateHref } from "@/content/form-templates";
import { routing } from "@/i18n/routing";
import sitemap from "@/app/sitemap";
import { FORMS, GRID_COLUMNS } from "../scripts/forms/content.mjs";

vi.mock("@/lib/seo", () => ({ absoluteUrl: (href: unknown, locale: string) => `${locale}:${typeof href === "string" ? href : JSON.stringify(href)}` }));

const PUBLIC_DIR = path.join(__dirname, "../public");
const DOWNLOADS = FORM_TEMPLATES.flatMap(({ file }) => [formTemplateHref(file, "docx"), formTemplateHref(file, "pdf")]);

describe("free form templates", () => {
  it("every download exists and nothing else is published in the folder", () => {
    const expected = [...DOWNLOADS, FORM_TEMPLATES_ZIP].map((href) => path.basename(href)).sort();

    expect(readdirSync(path.join(PUBLIC_DIR, "obrasci")).filter((name) => name !== "pregled").sort()).toEqual(expected);
    expect(existsSync(path.join(PUBLIC_DIR, FORM_TEMPLATES_ZIP))).toBe(true);
  });

  it.each(DOWNLOADS)("%s has the content of its file type", (href) => {
    const signature = readFileSync(path.join(PUBLIC_DIR, href)).subarray(0, 4).toString("latin1");

    expect(signature).toBe(href.endsWith(".pdf") ? "%PDF" : "PK\u0003\u0004");
  });

  it("every page of every form has a preview image, and there are no others", () => {
    const expected = FORM_TEMPLATES.flatMap(formPreviewImages).map((src) => path.basename(src)).sort();

    expect(readdirSync(path.join(PUBLIC_DIR, "obrasci/pregled")).sort()).toEqual(expected);
  });

  it("the page lists exactly the forms that are built", () => {
    expect(FORM_TEMPLATES.map(({ file }) => file).sort()).toEqual(FORMS.map(({ file }) => file).sort());
  });

  it("every row of fields and table header fills the page width", () => {
    const blocks = FORMS.flatMap((form) => form.blocks);
    const rows = blocks.flatMap((block) => (block.type === "fields" ? block.rows! : block.type === "table" ? [block.columns!] : []));

    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((row) => row.reduce((sum, [, width]) => sum + width, 0) !== GRID_COLUMNS)).toEqual([]);
  });

  it("no practice, person or contact from the source documents is left in the forms", () => {
    expect(JSON.stringify(FORMS)).not.toMatch(/konstantinovi|ilić|vujkov|@|\+ ?381/i);
  });

  it("the page is in the sitemap in Serbian only, at the agreed address", () => {
    const urls = sitemap().map((entry) => entry.url);

    expect(urls).toContain(`sr:${FORM_TEMPLATES_PATHNAME}`);
    expect(urls).not.toContain(`en:${FORM_TEMPLATES_PATHNAME}`);
    expect(routing.pathnames[FORM_TEMPLATES_PATHNAME].sr).toBe("/besplatni-obrasci-za-stomatoloske-ordinacije");
  });

  it("the FAQ says that the templates do not replace legal advice", () => {
    expect(FORM_TEMPLATES_PAGE.faq.map(({ a }) => a).join(" ")).toContain("ne zamenjuju pravni");
  });
});

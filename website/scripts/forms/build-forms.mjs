/**
 * Builds public/obrasci: every form as .docx and .pdf, and one ZIP with all of them. Run: pnpm forms:build
 * Also page images for the preview on the website. Needs macOS: uses installed tools instead of dependencies, Chrome
 * (path in CHROME_PATH, default below), `zip` and `swift` (Xcode command line tools).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FORMS } from "./content.mjs";
import { renderDocxParts } from "./render-docx.mjs";
import { renderHtml } from "./render-html.mjs";

const OUTPUT_DIR = path.resolve(import.meta.dirname, "../../public/obrasci");
const PREVIEW_DIR = path.join(OUTPUT_DIR, "pregled");
const ZIP_NAME = "mediva-stomatoloski-obrasci.zip";
const CHROME_PATH = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const CHROME_TIMEOUT_MS = 60_000;

function zipFiles(archivePath, directory, files) {
  rmSync(archivePath, { force: true });
  execFileSync("zip", ["-X", "-q", archivePath, ...files], { cwd: directory });
}

function buildDocx(form, workDir) {
  const directory = path.join(workDir, form.file);
  const parts = renderDocxParts(form);
  for (const [name, xml] of Object.entries(parts)) {
    mkdirSync(path.dirname(path.join(directory, name)), { recursive: true });
    writeFileSync(path.join(directory, name), xml);
  }
  zipFiles(path.join(OUTPUT_DIR, `${form.file}.docx`), directory, Object.keys(parts));
}

function buildPdf(form, workDir) {
  const htmlPath = path.join(workDir, `${form.file}.html`);
  writeFileSync(htmlPath, renderHtml(form));
  execFileSync(CHROME_PATH, [
    "--headless", "--disable-gpu", `--user-data-dir=${path.join(workDir, "chrome")}`, "--no-pdf-header-footer",
    `--print-to-pdf=${path.join(OUTPUT_DIR, `${form.file}.pdf`)}`, pathToFileURL(htmlPath).href,
  ], { stdio: "ignore", timeout: CHROME_TIMEOUT_MS });
}

function buildPreview(form) {
  execFileSync("swift", [path.join(import.meta.dirname, "pdf-to-images.swift"), path.join(OUTPUT_DIR, `${form.file}.pdf`), path.join(PREVIEW_DIR, form.file)]);
}

if (!existsSync(CHROME_PATH)) throw new Error(`Chrome not found at "${CHROME_PATH}"; set CHROME_PATH`);
rmSync(PREVIEW_DIR, { recursive: true, force: true });
mkdirSync(PREVIEW_DIR, { recursive: true });
const workDir = mkdtempSync(path.join(tmpdir(), "mediva-forms-"));
try {
  for (const form of FORMS) {
    buildDocx(form, workDir);
    buildPdf(form, workDir);
    buildPreview(form);
    console.log(`Built ${form.file}`);
  }
  zipFiles(path.join(OUTPUT_DIR, ZIP_NAME), OUTPUT_DIR, FORMS.flatMap(({ file }) => [`${file}.docx`, `${file}.pdf`]));
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

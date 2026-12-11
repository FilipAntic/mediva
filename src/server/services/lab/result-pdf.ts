import {
  PDFDocument, TextRenderingMode, popGraphicsState, pushGraphicsState, rgb, setLineWidth, setStrokingRgbColor, setTextRenderingMode,
  type Color, type PDFFont, type PDFImage, type PDFPage,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { printableText, type ResultDocument, type ResultSection } from "@/lib/lab/result-document";

/** A4 in PDF points; the layout follows the result mockup (screen 5). */
const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = { x: 42, top: 40, bottom: 48 };
const CONTENT_WIDTH = PAGE.width - 2 * MARGIN.x;
const SIZE = { body: 9.4, small: 8, labName: 14, protocolNo: 16.5, title: 13, section: 10.5 };
const LINE = 1.4;
const COLUMN_GAP = 21;
const LOGO = 63;
const SIGNATURE_WIDTH = 160;

const INK = rgb(0.06, 0.09, 0.16);
const MUTED = rgb(0.39, 0.45, 0.55);
const TEAL = rgb(0.06, 0.46, 0.43);
const BOX = rgb(0.973, 0.98, 0.984);
const HAIRLINE = rgb(0.886, 0.91, 0.941);
const DASH = rgb(0.83, 0.85, 0.88);

type Weight = "regular" | "bold";

/** Draws on A4 pages top to bottom; `y` is the baseline cursor of the current page. */
class Canvas {
  page: PDFPage;
  y = PAGE.height - MARGIN.top;
  private readonly glyphs: ReadonlySet<number>;

  constructor(private readonly pdf: PDFDocument, private readonly font: PDFFont) {
    this.page = pdf.addPage([PAGE.width, PAGE.height]);
    this.glyphs = new Set(font.getCharacterSet());
  }

  clean(text: string) {
    return printableText(text, (cp) => this.glyphs.has(cp));
  }

  width(text: string, size: number) {
    return this.font.widthOfTextAtSize(this.clean(text), size);
  }

  /** Starts a new page when fewer than `height` points are left. */
  ensure(height: number) {
    if (this.y - height >= MARGIN.bottom) return;
    this.page = this.pdf.addPage([PAGE.width, PAGE.height]);
    this.y = PAGE.height - MARGIN.top;
  }

  /** Bold is the regular font filled and outlined: the bundled font has one weight. */
  draw(text: string, x: number, y: number, opts: { size?: number; color?: Color; weight?: Weight } = {}) {
    const size = opts.size ?? SIZE.body;
    const color = opts.color ?? INK;
    const bold = opts.weight === "bold";
    if (bold) {
      const c = color as { red: number; green: number; blue: number };
      this.page.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.FillAndOutline), setLineWidth(size * 0.045), setStrokingRgbColor(c.red, c.green, c.blue));
    }
    this.page.drawText(this.clean(text), { x, y, size, font: this.font, color });
    if (bold) this.page.pushOperators(setTextRenderingMode(TextRenderingMode.Fill), popGraphicsState());
  }

  /** Lines of `text` that fit `width`. */
  wrap(text: string, size: number, width: number): string[] {
    const lines: string[] = [];
    for (const paragraph of this.clean(text).split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && this.font.widthOfTextAtSize(next, size) > width) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  /** Wrapped paragraph at the cursor, optionally preceded by a muted label on the first line. */
  paragraph(text: string, opts: { label?: string; size?: number; weight?: Weight; color?: Color; x?: number; width?: number } = {}) {
    const size = opts.size ?? SIZE.body;
    const x = opts.x ?? MARGIN.x;
    const labelText = opts.label ? `${opts.label} ` : "";
    const labelWidth = labelText ? this.width(labelText, size) : 0;
    const lines = this.wrap(text, size, (opts.width ?? CONTENT_WIDTH) - labelWidth);
    lines.forEach((line, index) => {
      this.ensure(size * LINE);
      this.y -= size * LINE;
      if (index === 0 && labelText) this.draw(labelText, x, this.y, { size, color: MUTED });
      this.draw(line, x + labelWidth, this.y, { size, weight: opts.weight, color: opts.color });
    });
  }

  rule(color: Color, thickness: number, gapBefore = 6, gapAfter = 10) {
    this.y -= gapBefore;
    this.page.drawLine({ start: { x: MARGIN.x, y: this.y }, end: { x: PAGE.width - MARGIN.x, y: this.y }, thickness, color });
    this.y -= gapAfter;
  }

  image(image: PDFImage, x: number, top: number) {
    const scale = Math.min(LOGO / image.width, LOGO / image.height, 1);
    this.page.drawImage(image, { x, y: top - image.height * scale, width: image.width * scale, height: image.height * scale });
  }
}

function drawHeader(c: Canvas, doc: ResultDocument, logo: PDFImage | null) {
  const top = c.y;
  const textX = MARGIN.x + (logo ? LOGO + 13 : 0);
  if (logo) c.image(logo, MARGIN.x, top);
  let y = top - SIZE.labName;
  c.draw(doc.lab.name, textX, y, { size: SIZE.labName, weight: "bold" });
  for (const line of doc.lab.contactLines) {
    y -= SIZE.body * LINE;
    c.draw(line, textX, y, { size: SIZE.body, color: MUTED });
  }
  const right = PAGE.width - MARGIN.x;
  const caption = "PROTOKOL BR.";
  c.draw(caption, right - c.width(caption, SIZE.small), top - SIZE.small, { size: SIZE.small, color: MUTED });
  c.draw(doc.protocolLabel, right - c.width(doc.protocolLabel, SIZE.protocolNo), top - SIZE.small - 4 - SIZE.protocolNo, { size: SIZE.protocolNo, weight: "bold" });
  c.y = Math.min(y, top - (logo ? LOGO : 0), top - SIZE.small - 4 - SIZE.protocolNo) - 4;
  c.rule(TEAL, 1.5, 6, 18);
  const titleWidth = c.width(doc.title, SIZE.title);
  c.y -= SIZE.title;
  c.draw(doc.title, (PAGE.width - titleWidth) / 2, c.y, { size: SIZE.title, weight: "bold" });
  c.y -= 14;
}

function drawPatientBox(c: Canvas, rows: [string, string][]) {
  const padding = 10;
  const rowHeight = SIZE.body * 1.6;
  const columnWidth = (CONTENT_WIDTH - 2 * padding - COLUMN_GAP) / 2;
  const lines = Math.ceil(rows.length / 2);
  const height = lines * rowHeight + 2 * padding - (rowHeight - SIZE.body);
  c.ensure(height + 10);
  c.page.drawRectangle({ x: MARGIN.x, y: c.y - height, width: CONTENT_WIDTH, height, color: BOX });
  rows.forEach(([label, value], index) => {
    const column = index % 2;
    const line = Math.floor(index / 2);
    const x = MARGIN.x + padding + column * (columnWidth + COLUMN_GAP);
    const y = c.y - padding - SIZE.body - line * rowHeight;
    const labelText = `${label}: `;
    c.draw(labelText, x, y, { color: MUTED });
    const bold = index < 2;
    const valueLines = c.wrap(value, SIZE.body, columnWidth - c.width(labelText, SIZE.body));
    c.draw(valueLines[0] ?? "", x + c.width(labelText, SIZE.body), y, { weight: bold ? "bold" : "regular" });
  });
  c.y -= height + 16;
}

function drawAntibiogram(c: Canvas, rows: [string, string][]) {
  const columnWidth = (CONTENT_WIDTH - COLUMN_GAP) / 2;
  const rowHeight = SIZE.body * 1.75;
  const half = Math.ceil(rows.length / 2);
  for (let i = 0; i < half; i++) {
    c.ensure(rowHeight);
    c.y -= rowHeight;
    for (const [column, row] of [[0, rows[i]], [1, rows[i + half]]] as const) {
      if (!row) continue;
      const x = MARGIN.x + column * (columnWidth + COLUMN_GAP);
      c.draw(row[0], x, c.y);
      c.draw(row[1], x + columnWidth - c.width(row[1], SIZE.body), c.y, { weight: "bold" });
      c.page.drawLine({ start: { x, y: c.y - 4 }, end: { x: x + columnWidth, y: c.y - 4 }, thickness: 0.6, color: DASH, dashArray: [2, 2] });
    }
  }
}

function drawSection(c: Canvas, section: ResultSection, index: number, legend: string) {
  c.ensure(SIZE.section * LINE + 3 * SIZE.body * LINE);
  c.y -= SIZE.section * LINE;
  c.draw(`${index + 1}. ${section.title}`, MARGIN.x, c.y, { size: SIZE.section, weight: "bold" });
  c.rule(HAIRLINE, 0.8, 5, 2);
  const resultText = section.resultNote ? `${section.result} · ${section.resultNote}` : section.result;
  c.paragraph(resultText, { label: "Rezultat:", weight: section.isPositive || !section.resultNote ? "bold" : "regular" });
  for (const antibiogram of section.antibiograms) {
    c.y -= 6;
    c.paragraph(`Antibiogram: ${antibiogram.organism}`, { weight: "bold" });
    c.paragraph(legend, { size: SIZE.small, color: MUTED });
    drawAntibiogram(c, antibiogram.rows);
  }
  if (section.comment) {
    c.y -= 4;
    c.paragraph(section.comment, { label: "Komentar:" });
  }
  c.y -= 16;
}

/** Signature block (lab footer text under a line) at the bottom of the last page. */
function drawSignature(c: Canvas, footer: string | null) {
  if (!footer) return;
  const lines = c.wrap(footer, SIZE.body, SIGNATURE_WIDTH);
  const height = 30 + lines.length * SIZE.body * LINE;
  c.ensure(height + 12);
  const x = PAGE.width - MARGIN.x - SIGNATURE_WIDTH;
  const lineY = MARGIN.bottom + height - 24;
  c.page.drawLine({ start: { x, y: lineY }, end: { x: x + SIGNATURE_WIDTH, y: lineY }, thickness: 0.8, color: INK });
  lines.forEach((line, i) => {
    const y = lineY - 12 - i * SIZE.body * LINE;
    c.draw(line, x + (SIGNATURE_WIDTH - c.width(line, SIZE.body)) / 2, y, { weight: i === 0 ? "bold" : "regular", color: i === 0 ? INK : MUTED });
  });
}

/** "Stranica 1 od 2" and a hairline at the bottom of every page. */
function drawPageNumbers(pdf: PDFDocument, c: Canvas) {
  const pages = pdf.getPages();
  pages.forEach((page, i) => {
    c.page = page;
    page.drawLine({ start: { x: MARGIN.x, y: MARGIN.bottom - 14 }, end: { x: PAGE.width - MARGIN.x, y: MARGIN.bottom - 14 }, thickness: 0.6, color: HAIRLINE });
    c.draw(`Stranica ${i + 1} od ${pages.length}`, MARGIN.x, MARGIN.bottom - 26, { size: SIZE.small, color: MUTED });
  });
}

/** A logo that cannot be read (damaged file) leaves the result without a logo instead of failing it. */
async function embedLogo(pdf: PDFDocument, png: Uint8Array): Promise<PDFImage | null> {
  try {
    return await pdf.embedPng(png);
  } catch {
    console.warn("[lab-result] logo could not be embedded; result issued without it");
    return null;
  }
}

/** The laboratory result as an A4 PDF, laid out like the approved mockup. */
export async function renderResultPdf(doc: ResultDocument, assets: { font: Uint8Array; logoPng?: Uint8Array | null }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Nalaz ${doc.protocolLabel} – ${doc.lab.name}`);
  const font = await pdf.embedFont(assets.font, { subset: true });
  const c = new Canvas(pdf, font);
  const logo = assets.logoPng ? await embedLogo(pdf, assets.logoPng) : null;

  drawHeader(c, doc, logo);
  drawPatientBox(c, doc.patientRows);
  doc.analyses.forEach((section, index) => drawSection(c, section, index, doc.legend));
  drawSignature(c, doc.footer);
  drawPageNumbers(pdf, c);
  return pdf.save();
}

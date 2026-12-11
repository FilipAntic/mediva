import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { printableText, type ResultDocument } from "@/lib/lab/result-document";

/** A4 in PDF points. */
const PAGE = { width: 595.28, height: 841.89 };
const MARGIN = 48;
const SIZE = { title: 15, heading: 11.5, text: 9.5, small: 8.5 };
const LINE = 1.35;
const INK = rgb(0.06, 0.09, 0.16);
const MUTED = rgb(0.4, 0.45, 0.52);
const RULE = rgb(0.06, 0.46, 0.43);
const LOGO_MAX = { width: 110, height: 60 };

/** Writes lines top to bottom and starts a new page when one is full. */
class Writer {
  private page: PDFPage;
  private y = PAGE.height - MARGIN;
  private readonly glyphs: ReadonlySet<number>;

  constructor(private readonly pdf: PDFDocument, private readonly font: PDFFont) {
    this.page = pdf.addPage([PAGE.width, PAGE.height]);
    this.glyphs = new Set(font.getCharacterSet());
  }

  private clean(text: string) {
    return printableText(text, (cp) => this.glyphs.has(cp));
  }

  private ensure(height: number) {
    if (this.y - height >= MARGIN) return;
    this.page = this.pdf.addPage([PAGE.width, PAGE.height]);
    this.y = PAGE.height - MARGIN;
  }

  /** Splits text into lines that fit `width`. */
  private wrap(text: string, size: number, width: number): string[] {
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

  text(text: string, opts: { size?: number; color?: ReturnType<typeof rgb>; indent?: number; gapAfter?: number } = {}) {
    const size = opts.size ?? SIZE.text;
    const x = MARGIN + (opts.indent ?? 0);
    for (const line of this.wrap(text, size, PAGE.width - MARGIN - x)) {
      this.ensure(size * LINE);
      this.y -= size * LINE;
      this.page.drawText(line, { x, y: this.y, size, font: this.font, color: opts.color ?? INK });
    }
    this.y -= opts.gapAfter ?? 0;
  }

  /** Label on the left, value on the right of a column (dotted antibiogram line or a data row). */
  pair(label: string, value: string, opts: { x: number; width: number; size?: number }) {
    const size = opts.size ?? SIZE.text;
    const cleanValue = this.clean(value);
    this.page.drawText(this.clean(label), { x: opts.x, y: this.y, size, font: this.font, color: MUTED });
    const valueWidth = this.font.widthOfTextAtSize(cleanValue, size);
    this.page.drawText(cleanValue, { x: opts.x + opts.width - valueWidth, y: this.y, size, font: this.font, color: INK });
  }

  newLine(size = SIZE.text) {
    this.ensure(size * LINE);
    this.y -= size * LINE;
  }

  rule(thickness = 0.8) {
    this.ensure(10);
    this.y -= 6;
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: PAGE.width - MARGIN, y: this.y }, thickness, color: RULE });
    this.y -= 8;
  }

  image(image: PDFImage) {
    const scale = Math.min(LOGO_MAX.width / image.width, LOGO_MAX.height / image.height, 1);
    const w = image.width * scale;
    const h = image.height * scale;
    this.page.drawImage(image, { x: PAGE.width - MARGIN - w, y: PAGE.height - MARGIN - h, width: w, height: h });
  }

  get columnWidth() {
    return (PAGE.width - 2 * MARGIN - 24) / 2;
  }

  get left() {
    return MARGIN;
  }
}

function writeAnalyses(w: Writer, doc: ResultDocument) {
  for (const section of doc.analyses) {
    w.text(section.title, { size: SIZE.heading, gapAfter: 2 });
    w.text(`Rezultat: ${section.resultLine}`);
    if (section.comment) w.text(section.comment);
    for (const antibiogram of section.antibiograms) {
      w.text(antibiogram.heading, { size: SIZE.small, color: MUTED, gapAfter: 2 });
      const rows = antibiogram.groups.flatMap((g) => [{ group: g.groupName }, ...g.rows.map(([name, value]) => ({ name, value }))]);
      for (const row of rows) {
        if ("group" in row) {
          w.text(row.group, { size: SIZE.small, color: MUTED });
        } else {
          w.newLine();
          w.pair(row.name, row.value, { x: w.left + 8, width: w.columnWidth });
        }
      }
    }
    w.newLine();
  }
}

/** The laboratory result as a PDF (A4), laid out like Biohem's. */
export async function renderResultPdf(doc: ResultDocument, assets: { font: Uint8Array; logoPng?: Uint8Array | null }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${doc.title} – ${doc.lab.name}`);
  const font = await pdf.embedFont(assets.font, { subset: true });
  const w = new Writer(pdf, font);
  if (assets.logoPng) w.image(await pdf.embedPng(assets.logoPng));

  w.text(doc.lab.name, { size: SIZE.heading });
  for (const line of doc.lab.contactLines) w.text(line, { size: SIZE.small, color: MUTED });
  w.rule(1.5);
  w.text(doc.title, { size: SIZE.title, gapAfter: 4 });
  for (const [label, value] of doc.patientRows) {
    w.newLine();
    w.pair(label, value, { x: w.left, width: w.columnWidth });
  }
  w.rule(1.5);
  writeAnalyses(w, doc);
  if (doc.legend.length) {
    w.text("Napomena", { size: SIZE.small, gapAfter: 1 });
    for (const line of doc.legend) w.text(line, { size: SIZE.small, color: MUTED });
  }
  if (doc.footer) {
    w.rule();
    w.text(doc.footer);
  }
  return pdf.save();
}

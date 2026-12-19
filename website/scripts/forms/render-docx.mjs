import { GRID_COLUMNS } from "./content.mjs";

/** Minimal WordprocessingML writer: returns the XML parts of a .docx by path. Sizes are in twips (1/1440 inch). */
const PAGE = { width: 11906, height: 16838, margin: 907 };
const CONTENT_WIDTH = PAGE.width - 2 * PAGE.margin;
const GRID_WIDTH = Math.floor(CONTENT_WIDTH / GRID_COLUMNS);
const YES_NO_WIDTH = 620;
const CHECKBOX = "☐";
const NAMESPACE = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const escapeXml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** `size` is in half-points. Checkbox glyphs need a font that has them. */
function run(text, { isBold, size, color, font } = {}) {
  const properties = [
    font && `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/>`, isBold && "<w:b/>",
    color && `<w:color w:val="${color}"/>`, size && `<w:sz w:val="${size}"/>`,
  ].filter(Boolean).join("");
  return `<w:r><w:rPr>${properties}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}
const checkbox = (size = 22) => run(CHECKBOX, { size, font: "MS Gothic" });

function paragraph(runs, { before = 0, after = 80, align, indent = 0, hanging = 0, style, isKeptWithNext, isKeptTogether } = {}) {
  const properties = [
    style && `<w:pStyle w:val="${style}"/>`, isKeptWithNext && "<w:keepNext/>", isKeptTogether && "<w:keepLines/>",
    `<w:spacing w:before="${before}" w:after="${after}"/>`, (indent || hanging) && `<w:ind w:left="${indent}" w:hanging="${hanging}"/>`,
    align && `<w:jc w:val="${align}"/>`,
  ].filter(Boolean).join("");
  return `<w:p><w:pPr>${properties}</w:pPr>${runs}</w:p>`;
}
/** Word joins two tables that touch, so every table ends with a small empty paragraph. */
const TABLE_GAP = `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="120" w:lineRule="exact"/></w:pPr></w:p>`;

function cell(content, { width, span = 1, shade, verticalMerge, verticalAlign }) {
  const properties = [
    `<w:tcW w:w="${width}" w:type="dxa"/>`, span > 1 && `<w:gridSpan w:val="${span}"/>`,
    verticalMerge && (verticalMerge === "start" ? '<w:vMerge w:val="restart"/>' : "<w:vMerge/>"),
    shade && `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>`, verticalAlign && `<w:vAlign w:val="${verticalAlign}"/>`,
  ].filter(Boolean).join("");
  return `<w:tc><w:tcPr>${properties}</w:tcPr>${content}</w:tc>`;
}
function tableRow(cells, { height, isHeader } = {}) {
  return `<w:tr><w:trPr><w:cantSplit/>${height ? `<w:trHeight w:val="${height}" w:hRule="atLeast"/>` : ""}${isHeader ? "<w:tblHeader/>" : ""}</w:trPr>${cells}</w:tr>`;
}
function table(rows, columnWidths, { hasInnerColumns = true } = {}) {
  const line = (side, color = "888888") => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="${color}"/>`;
  const borders = hasInnerColumns ? ["top", "left", "bottom", "right", "insideH", "insideV"].map((side) => line(side)).join("") : line("bottom", "CCCCCC") + line("insideH", "CCCCCC");
  const total = columnWidths.reduce((sum, width) => sum + width, 0);
  return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="85" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${columnWidths.map((width) => `<w:gridCol w:w="${width}"/>`).join("")}</w:tblGrid>${rows.join("")}</w:tbl>${TABLE_GAP}`;
}

const gridWidths = () => Array(GRID_COLUMNS).fill(GRID_WIDTH);
/** The label, and under it a line of normal size to type in. */
const fieldContent = (label, align) => paragraph(run(label, { size: 15, color: "444444" }), { after: 0, align }) + paragraph("", { after: 0, align });
const fieldCell = ([label, width]) => cell(fieldContent(label), { width: width * GRID_WIDTH, span: width });

function fieldsXml({ rows, isTall }) {
  return table(rows.map((row) => tableRow(row.map(fieldCell).join(""), { height: isTall ? 960 : 560 })), gridWidths());
}

function yesNoXml({ rows }) {
  const textWidth = GRID_WIDTH * GRID_COLUMNS - 2 * YES_NO_WIDTH;
  const widths = [textWidth, YES_NO_WIDTH, YES_NO_WIDTH];
  const mark = cell(paragraph(checkbox(20), { after: 0, align: "center" }), { width: YES_NO_WIDTH, verticalAlign: "center" });
  const wide = (content) => cell(content, { width: textWidth + 2 * YES_NO_WIDTH, span: 3 });
  const label = (text) => cell(paragraph(run(text, { isBold: true, size: 17 }), { after: 0, align: "center" }), { width: YES_NO_WIDTH });
  const header = tableRow(cell(paragraph("", { after: 0 }), { width: textWidth }) + label("DA") + label("NE"), { isHeader: true });
  const body = rows.map((row) => {
    if (row.group) return tableRow(wide(paragraph(run(row.group, { isBold: true }), { before: 30, after: 30, isKeptWithNext: true })));
    if (row.detail) return tableRow(wide(fieldContent(row.detail)));
    return tableRow(cell(paragraph(run(row.text), { before: 20, after: 20, indent: row.isIndented ? 280 : 0 }), { width: textWidth, verticalAlign: "center" }) + mark + mark);
  });
  return table([header, ...body], widths, { hasInnerColumns: false });
}

function tableXml({ columns, emptyRows }) {
  const header = tableRow(columns.map(([label, width]) => cell(paragraph(run(label, { isBold: true, size: 16 }), { before: 30, after: 30 }), { width: width * GRID_WIDTH, span: width, shade: "EEF2F4" })).join(""), { isHeader: true });
  const emptyRow = tableRow(columns.map(([, width]) => cell(paragraph("", { after: 0 }), { width: width * GRID_WIDTH, span: width, verticalAlign: "center" })).join(""), { height: 425 });
  return table([header, ...Array(emptyRows).fill(emptyRow)], gridWidths());
}

function clinicHeaderXml() {
  const stamp = { width: 6 * GRID_WIDTH, span: 6 };
  return table([
    tableRow(cell(fieldContent("Logo ili pečat ordinacije", "center"), { ...stamp, verticalMerge: "start" }) + fieldCell(["Naziv ordinacije", 14]), { height: 480 }),
    tableRow(cell(paragraph("", { after: 0 }), { ...stamp, verticalMerge: "continue" }) + fieldCell(["Adresa", 8]) + fieldCell(["Telefon / e-mail", 6]), { height: 480 }),
  ], gridWidths());
}

const BLOCKS = {
  heading: ({ text }) => paragraph(run(text), { before: 160, after: 40, style: "Heading2", isKeptWithNext: true }),
  text: ({ text, isStrong }) => paragraph(run(text, { isBold: isStrong }), { before: 60, after: 80 }),
  bullets: ({ items }) => items.map((item) => paragraph(run("•\u00a0\u00a0") + run(item), { after: 40, indent: 260, hanging: 260, isKeptTogether: true })).join(""),
  choices: ({ text, options }) => paragraph(run(`${text}   `) + options.map((option) => checkbox() + run(` ${option}     `, { isBold: true })).join(""), { after: 100 }),
  checkItems: ({ items }) => items.map(([title, text]) => paragraph(checkbox() + run(` ${title}. `, { isBold: true }) + run(text), { after: 80, indent: 340, hanging: 340, isKeptTogether: true })).join(""),
  fields: fieldsXml,
  yesNo: yesNoXml,
  table: tableXml,
};

function documentXml({ title, blocks }) {
  const body = clinicHeaderXml() + paragraph(run(title), { before: 160, after: 160, align: "center", style: "Title" }) + blocks.map((block) => BLOCKS[block.type](block)).join("");
  const { width, height, margin } = PAGE;
  return `${XML_HEADER}<w:document ${NAMESPACE}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="${width}" w:h="${height}"/><w:pgMar w:top="794" w:right="${margin}" w:bottom="907" w:left="${margin}" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

const STYLES_XML = `${XML_HEADER}<w:styles ${NAMESPACE}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="19"/><w:szCs w:val="19"/><w:lang w:val="sr-Latn-RS"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="29"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="21"/></w:rPr></w:style></w:styles>`;
const footerXml = (title) => `${XML_HEADER}<w:ftr ${NAMESPACE}>${paragraph(run(`${title} · Obrazac preuzet sa mediva.rs`, { size: 15, color: "777777" }), { after: 0 })}</w:ftr>`;
const CONTENT_TYPES_XML = `${XML_HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
const relationships = (items) => `${XML_HEADER}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([type, target], index) => `<Relationship Id="rId${index + 1}" Type="${type}" Target="${target}"/>`).join("")}</Relationships>`;
const coreXml = (title) => `${XML_HEADER}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(title)}</dc:title><dc:creator>Mediva</dc:creator></cp:coreProperties>`;

/** [Content_Types].xml comes first: some readers expect it at the start of the archive. */
export function renderDocxParts(form) {
  return {
    "[Content_Types].xml": CONTENT_TYPES_XML,
    "_rels/.rels": relationships([[`${RELATIONSHIPS}/officeDocument`, "word/document.xml"], ["http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"]]),
    "docProps/core.xml": coreXml(form.title),
    "word/document.xml": documentXml(form),
    "word/styles.xml": STYLES_XML,
    "word/footer1.xml": footerXml(form.title),
    "word/_rels/document.xml.rels": relationships([[`${RELATIONSHIPS}/styles`, "styles.xml"], [`${RELATIONSHIPS}/footer`, "footer1.xml"]]),
  };
}

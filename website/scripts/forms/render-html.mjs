import { GRID_COLUMNS } from "./content.mjs";

const CHECKBOX = '<span class="box"></span>';
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const gridColumns = () => `<colgroup>${"<col>".repeat(GRID_COLUMNS)}</colgroup>`;

function fieldsHtml({ rows, isTall }) {
  const cells = (row) => row.map(([label, width]) => `<td colspan="${width}">${escapeHtml(label)}</td>`).join("");
  return `<table class="fields${isTall ? " tall" : ""}">${gridColumns()}${rows.map((row) => `<tr>${cells(row)}</tr>`).join("")}</table>`;
}

function yesNoRowHtml(row) {
  if (row.group) return `<tr><td colspan="3"><b>${escapeHtml(row.group)}</b></td></tr>`;
  if (row.detail) return `<tr class="detail"><td colspan="3">${escapeHtml(row.detail)}</td></tr>`;
  return `<tr><td${row.isIndented ? ' class="indented"' : ""}>${escapeHtml(row.text)}</td><td class="mark">${CHECKBOX}</td><td class="mark">${CHECKBOX}</td></tr>`;
}

function tableHtml({ columns, emptyRows }) {
  const head = columns.map(([label, width]) => `<th colspan="${width}">${escapeHtml(label)}</th>`).join("");
  const emptyRow = `<tr>${columns.map(([, width]) => `<td colspan="${width}"></td>`).join("")}</tr>`;
  return `<table class="grid">${gridColumns()}<thead><tr>${head}</tr></thead><tbody>${emptyRow.repeat(emptyRows)}</tbody></table>`;
}

const BLOCKS = {
  heading: ({ text }) => `<h2>${escapeHtml(text)}</h2>`,
  text: ({ text, isStrong }) => `<p${isStrong ? ' class="strong"' : ""}>${escapeHtml(text)}</p>`,
  bullets: ({ items }) => `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`,
  choices: ({ text, options }) => `<p>${escapeHtml(text)} ${options.map((option) => `<span class="choice">${CHECKBOX} <b>${escapeHtml(option)}</b></span>`).join(" ")}</p>`,
  checkItems: ({ items }) => items.map(([title, text]) => `<p class="check">${CHECKBOX} <b>${escapeHtml(title)}.</b> ${escapeHtml(text)}</p>`).join(""),
  fields: fieldsHtml,
  yesNo: ({ rows }) => `<table class="yesno"><thead><tr><th></th><th>DA</th><th>NE</th></tr></thead><tbody>${rows.map(yesNoRowHtml).join("")}</tbody></table>`,
  table: tableHtml,
};

const stylesFor = (title) => `
@page { size: A4; margin: 14mm 16mm 16mm; @bottom-left { content: "${title} · Obrazac preuzet sa mediva.rs"; font: 7.5pt Arial; color: #777; } @bottom-right { content: "Strana " counter(page) " / " counter(pages); font: 7.5pt Arial; color: #777; } }
* { box-sizing: border-box; }
body { margin: 0; font: 9.5pt/1.4 Arial, sans-serif; color: #111; }
h1 { font-size: 14.5pt; text-align: center; margin: 5mm 0 4mm; }
h2 { font-size: 10.5pt; margin: 3.5mm 0 1mm; break-after: avoid; }
p { margin: 2mm 0; } .strong { font-weight: bold; } .check { margin: 1.8mm 0; padding-left: 6mm; text-indent: -6mm; break-inside: avoid; } .check .box { margin-right: 2mm; text-indent: 0; }
ul { margin: 1mm 0 2mm; padding-left: 5mm; } li { margin: 0.8mm 0; break-inside: avoid; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; margin: 2.5mm 0; } tr { break-inside: avoid; } table.tall { break-inside: avoid; }
.fields td { border: 0.5pt solid #888; height: 10.5mm; padding: 0.8mm 1.5mm; vertical-align: top; font-size: 7.5pt; color: #444; } .tall td { height: 17mm; }
.clinic td { height: 8.5mm; } .clinic .stamp { text-align: center; }
.yesno th { font-size: 8.5pt; width: 11mm; } .yesno th:first-child { width: auto; } .yesno td { border-top: 0.5pt solid #ccc; padding: 0.75mm 1.5mm; } .yesno .indented { padding-left: 6mm; } .yesno .mark { text-align: center; } .yesno .detail td { height: 9mm; vertical-align: top; font-size: 8.5pt; color: #444; border-top: 0; }
.grid th { background: #eef2f4; font-size: 8pt; text-align: left; } .grid th, .grid td { border: 0.5pt solid #888; padding: 1mm 1.5mm; } .grid td { height: 7.5mm; }
.box { display: inline-block; width: 3.4mm; height: 3.4mm; border: 0.8pt solid #222; vertical-align: -0.5mm; } .choice { margin-left: 4mm; white-space: nowrap; }
`;

const CLINIC_HEADER = `<table class="fields clinic">${gridColumns()}
<tr><td class="stamp" rowspan="2" colspan="6">Logo ili pečat ordinacije</td><td colspan="14">Naziv ordinacije</td></tr>
<tr><td colspan="8">Adresa</td><td colspan="6">Telefon / e-mail</td></tr></table>`;

export function renderHtml({ title, blocks }) {
  const body = blocks.map((block) => BLOCKS[block.type](block)).join("\n");
  return `<!DOCTYPE html><html lang="sr-Latn"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${stylesFor(title)}</style></head><body>${CLINIC_HEADER}<h1>${escapeHtml(title)}</h1>${body}</body></html>`;
}

/**
 * CSV in the format Serbian Excel opens directly: UTF-8 with BOM, ";" separator. Cells that a spreadsheet
 * would treat as formulas are neutralized (CSV injection).
 */
function cell(value: string | null | undefined): string {
  let s = value ?? "";
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], lines: (string | null)[][]): string {
  return "﻿" + [header, ...lines].map((row) => row.map(cell).join(";")).join("\r\n") + "\r\n";
}

import type { LabResult, LabSusceptibility, Sex } from "@prisma/client";
import { formatProtocolNumber } from "./protocol-number";
import { formatDate } from "../dates";

/** Everything printed on a laboratory result, already in printable words (no layout). */
export interface ResultDocument {
  lab: { name: string; contactLines: string[] };
  title: string;
  patientRows: [string, string][];
  analyses: ResultSection[];
  legend: string[];
  footer: string | null;
}

export interface ResultSection {
  title: string;
  resultLine: string;
  comment: string | null;
  antibiograms: { heading: string; groups: { groupName: string; rows: [string, LabSusceptibility][] }[] }[];
}

export interface ResultDocumentInput {
  lab: { name: string; locationName: string; address: string | null; phone: string | null; email: string | null; taxId: string | null; footer: string | null };
  protocol: { number: number; year: number; createdAt: Date };
  patient: { firstName: string; lastName: string; dateOfBirth: Date | null; nationalId: string | null; sex: Sex };
  analyses: {
    name: string;
    result: LabResult | null;
    comment: string | null;
    isolates: { organismName: string; colonyCount: string | null; susceptibilities: { antibioticName: string; value: LabSusceptibility }[] }[];
  }[];
  /** Antibiotic classes in print order (the lab's catalog). */
  antibioticGroups: { groupName: string; names: string[] }[];
  timezone: string;
}

const SEX_LABEL: Record<Sex, string> = { male: "Muški", female: "Ženski", unknown: "" };
const OTHER_GROUP = "Ostalo";

/** Biohem's legend for antibiograms (EUCAST wording). */
export const SUSCEPTIBILITY_LEGEND = [
  "S – Osetljiv pri standardnom režimu doziranja",
  "I – Osetljiv pri povećanoj izloženosti",
  "R – Neosetljiv",
];

function resultLine(analysis: ResultDocumentInput["analyses"][number]): string {
  if (analysis.result === "positive") {
    const first = analysis.isolates[0];
    return first ? `${first.organismName}${first.colonyCount ? ` ${first.colonyCount}` : ""}` : "POZITIVAN";
  }
  if (analysis.result === "negative") return analysis.comment ?? "NEGATIVAN";
  return "U radu";
}

/** Antibiogram lines in the catalog's class order; antibiotics the catalog does not know go under "Ostalo". */
function groupSusceptibilities(
  susceptibilities: { antibioticName: string; value: LabSusceptibility }[],
  groups: ResultDocumentInput["antibioticGroups"],
) {
  const valueOf = new Map(susceptibilities.map((s) => [s.antibioticName, s.value]));
  const known = new Set(groups.flatMap((g) => g.names));
  const ordered = groups
    .map((g) => ({ groupName: g.groupName, rows: g.names.filter((n) => valueOf.has(n)).map((n): [string, LabSusceptibility] => [n, valueOf.get(n)!]) }))
    .filter((g) => g.rows.length > 0);
  const other = susceptibilities.filter((s) => !known.has(s.antibioticName)).map((s): [string, LabSusceptibility] => [s.antibioticName, s.value]);
  return other.length ? [...ordered, { groupName: OTHER_GROUP, rows: other }] : ordered;
}

export function buildResultDocument(input: ResultDocumentInput): ResultDocument {
  const { lab, protocol, patient } = input;
  const contactLines = [
    lab.locationName,
    lab.address,
    lab.phone,
    lab.email,
    lab.taxId ? `PIB: ${lab.taxId}` : null,
  ].filter((line): line is string => !!line);
  const analyses = input.analyses.map((a): ResultSection => ({
    title: a.name,
    resultLine: resultLine(a),
    comment: a.result === "positive" ? a.comment : null,
    antibiograms: a.result === "positive"
      ? a.isolates
          .filter((iso) => iso.susceptibilities.length > 0)
          .map((iso) => ({ heading: `Antibiogram: ${iso.organismName}`, groups: groupSusceptibilities(iso.susceptibilities, input.antibioticGroups) }))
      : [],
  }));
  return {
    lab: { name: lab.name, contactLines },
    title: "NALAZ",
    patientRows: [
      ["Ime i prezime", `${patient.firstName} ${patient.lastName}`],
      ["Datum rođenja", patient.dateOfBirth ? formatDate(patient.dateOfBirth, "UTC") : ""],
      ["JMBG", patient.nationalId ?? ""],
      ["Pol", SEX_LABEL[patient.sex]],
      ["Broj protokola", formatProtocolNumber(protocol.number)],
      ["Datum protokola", formatDate(protocol.createdAt, input.timezone)],
    ],
    analyses,
    legend: analyses.some((a) => a.antibiograms.length > 0) ? SUSCEPTIBILITY_LEGEND : [],
    footer: lab.footer,
  };
}

/** Characters the embedded font cannot draw, written out instead of being dropped. */
const REPLACEMENTS: Record<string, string> = { "β": "beta", "α": "alfa", "γ": "gama" };

export function printableText(text: string, hasGlyph: (codePoint: number) => boolean): string {
  return [...text].map((c) => (hasGlyph(c.codePointAt(0)!) ? c : REPLACEMENTS[c] ?? "?")).join("");
}

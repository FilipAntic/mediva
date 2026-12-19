import type { LabResult, LabSusceptibility, Sex } from "@prisma/client";
import { formatProtocolLabel } from "./protocol-number";
import { formatDate, formatDateTime } from "../dates";

/** Everything printed on a laboratory result, already in printable words (layout is in result-pdf.ts). */
export interface ResultDocument {
  lab: { name: string; contactLines: string[] };
  protocolLabel: string;
  title: string;
  /** Pairs shown in two columns in the patient box. */
  patientRows: [string, string][];
  analyses: ResultSection[];
  legend: string;
  footer: string | null;
}

export interface ResultSection {
  title: string;
  /** "NEGATIVAN" / organism; `resultNote` follows it on the same line. */
  result: string;
  resultNote: string | null;
  isPositive: boolean;
  antibiograms: { organism: string; rows: [string, LabSusceptibility][] }[];
  comment: string | null;
}

export interface ResultDocumentInput {
  lab: { name: string; locationName: string; address: string | null; phone: string | null; email: string | null; taxId: string | null; footer: string | null };
  protocol: { number: number; year: number; createdAt: Date; completedAt: Date | null; diagnosis: string | null; referredBy: string | null };
  patient: { firstName: string; lastName: string; patientNumber: number; dateOfBirth: Date | null; nationalId: string | null; sex: Sex };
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

const SEX_LABEL: Record<Sex, string> = { male: "Muški", female: "Ženski", unknown: "—" };

/** Biohem's wording for the antibiogram letters (EUCAST). */
export const SUSCEPTIBILITY_LEGEND =
  "S – osetljiv pri standardnom režimu doziranja · I – osetljiv pri povećanoj izloženosti · R – neosetljiv";

/** Antibiogram lines in the catalog's class order; antibiotics the catalog does not know come last. */
function orderSusceptibilities(
  susceptibilities: { antibioticName: string; value: LabSusceptibility }[],
  groups: ResultDocumentInput["antibioticGroups"],
): [string, LabSusceptibility][] {
  const rank = new Map(groups.flatMap((g) => g.names).map((name, index) => [name, index]));
  return [...susceptibilities]
    .sort((a, b) => (rank.get(a.antibioticName) ?? Infinity) - (rank.get(b.antibioticName) ?? Infinity) || a.antibioticName.localeCompare(b.antibioticName, "sr"))
    .map((s) => [s.antibioticName, s.value]);
}

function section(a: ResultDocumentInput["analyses"][number], groups: ResultDocumentInput["antibioticGroups"]): ResultSection {
  if (a.result === "positive") {
    const organisms = a.isolates.map((i) => `${i.organismName}${i.colonyCount ? ` ${i.colonyCount}` : ""}`);
    return {
      title: a.name,
      result: organisms.join("; ") || "POZITIVAN",
      resultNote: null,
      isPositive: true,
      antibiograms: a.isolates
        .filter((i) => i.susceptibilities.length > 0)
        .map((i) => ({ organism: i.organismName, rows: orderSusceptibilities(i.susceptibilities, groups) })),
      comment: a.comment,
    };
  }
  return { title: a.name, result: a.result === "negative" ? "NEGATIVAN" : "U RADU", resultNote: a.comment, isPositive: false, antibiograms: [], comment: null };
}

/** "Preševo, Glavna 1"; an address that already names the town is not repeated ("Glavna 1, Niš", not "Niš, Glavna 1, Niš"). */
function locationLine(locationName: string, address: string | null): string {
  if (!address) return locationName;
  return address.includes(locationName) ? address : `${locationName}, ${address}`;
}

export function buildResultDocument(input: ResultDocumentInput): ResultDocument {
  const { lab, protocol, patient, timezone } = input;
  const contactLines = [
    locationLine(lab.locationName, lab.address),
    [lab.phone, lab.email].filter(Boolean).join(" · "),
    lab.taxId ? `PIB ${lab.taxId}` : "",
  ].filter((line) => line.length > 0);
  return {
    lab: { name: lab.name, contactLines },
    protocolLabel: formatProtocolLabel(protocol.number, protocol.year),
    title: "NALAZ MIKROBIOLOŠKOG ISPITIVANJA",
    patientRows: [
      ["Ime i prezime", `${patient.firstName} ${patient.lastName}`],
      ["Evidencioni broj", String(patient.patientNumber)],
      ["Datum rođenja", patient.dateOfBirth ? formatDate(patient.dateOfBirth, "UTC") : "—"],
      ["Pol", SEX_LABEL[patient.sex]],
      ["JMBG", patient.nationalId ?? "—"],
      ["Uputio", protocol.referredBy ?? "Po sopstvenom zahtevu"],
      ["Dijagnoza", protocol.diagnosis ?? "—"],
      ["Uzorak primljen", formatDateTime(protocol.createdAt, timezone)],
      ["Nalaz izdat", protocol.completedAt ? formatDateTime(protocol.completedAt, timezone) : "—"],
    ],
    analyses: input.analyses.map((a) => section(a, input.antibioticGroups)),
    legend: SUSCEPTIBILITY_LEGEND,
    footer: lab.footer,
  };
}

/** Characters the embedded font cannot draw, written out instead of being dropped. */
const REPLACEMENTS: Record<string, string> = { "β": "beta", "α": "alfa", "γ": "gama" };

export function printableText(text: string, hasGlyph: (codePoint: number) => boolean): string {
  return [...text].map((c) => (hasGlyph(c.codePointAt(0)!) ? c : REPLACEMENTS[c] ?? "?")).join("");
}

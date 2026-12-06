/**
 * Dental domain helpers — FDI (ISO 3950) tooth numbering, surfaces and the default finding catalog.
 *
 * IMPORTANT: the finding catalog below is a starting point for the MVP UI and must be reviewed by the
 * clinic's dentists. Codes are stored as strings so the catalog can be extended without migrations.
 */

/** Chart layout as seen by the dentist facing the patient: patient's right on the left. */
export const PERMANENT_UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const PERMANENT_LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
export const PRIMARY_UPPER = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65];
export const PRIMARY_LOWER = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75];

export function isFdiTooth(n: number): boolean {
  if (!Number.isInteger(n)) return false;
  const q = Math.floor(n / 10);
  const t = n % 10;
  return (q >= 1 && q <= 4 && t >= 1 && t <= 8) || (q >= 5 && q <= 8 && t >= 1 && t <= 5);
}

export function quadrant(tooth: number): number {
  return Math.floor(tooth / 10);
}

export function isUpper(tooth: number): boolean {
  return [1, 2, 5, 6].includes(quadrant(tooth));
}

/** Quadrants 1/4/5/8 are on the patient's right (left side of the chart). */
export function isPatientRight(tooth: number): boolean {
  return [1, 4, 5, 8].includes(quadrant(tooth));
}

export function isAnterior(tooth: number): boolean {
  return tooth % 10 <= 3;
}

export function isPrimary(tooth: number): boolean {
  return quadrant(tooth) >= 5;
}

export const SURFACES = ["M", "D", "O", "B", "L"] as const;
export type Surface = (typeof SURFACES)[number];

/** Display label of a canonical surface for a given tooth (Serbian clinical convention). */
export function surfaceLabel(surface: Surface, tooth: number): string {
  switch (surface) {
    case "M": return "M";
    case "D": return "D";
    case "O": return isAnterior(tooth) ? "I" : "O";
    case "B": return "V";
    case "L": return isUpper(tooth) ? "P" : "L";
  }
}

export function surfaceName(surface: Surface, tooth: number): string {
  switch (surface) {
    case "M": return "mezijalno";
    case "D": return "distalno";
    case "O": return isAnterior(tooth) ? "incizalno" : "okluzalno";
    case "B": return "vestibularno";
    case "L": return isUpper(tooth) ? "palatinalno" : "lingvalno";
  }
}

export function formatSurfaces(surfaces: readonly string[], tooth: number | null): string {
  if (!surfaces.length || tooth == null) return "";
  return SURFACES.filter((s) => surfaces.includes(s)).map((s) => surfaceLabel(s, tooth)).join("");
}

export type FindingCategory = "condition" | "existing";

export interface FindingDef {
  code: string;
  label: string;
  category: FindingCategory;
  /** Whether surfaces make sense for this finding. */
  surfaces: boolean;
  /** Visual marker on the chart. */
  marker: "fill" | "cross" | "ring" | "line" | "dot" | "implant" | "pontic" | "denture";
}

export const FINDINGS: FindingDef[] = [
  { code: "caries", label: "Karijes", category: "condition", surfaces: true, marker: "fill" },
  { code: "fracture", label: "Fraktura", category: "condition", surfaces: true, marker: "fill" },
  { code: "periapical_lesion", label: "Periapikalna promena", category: "condition", surfaces: false, marker: "dot" },
  { code: "mobility", label: "Pokretljivost", category: "condition", surfaces: false, marker: "dot" },
  { code: "impacted", label: "Impaktiran zub", category: "condition", surfaces: false, marker: "dot" },
  { code: "extraction_indicated", label: "Indikovano vađenje", category: "condition", surfaces: false, marker: "cross" },
  { code: "other_condition", label: "Drugo (u napomeni)", category: "condition", surfaces: true, marker: "dot" },
  { code: "filling", label: "Ispun", category: "existing", surfaces: true, marker: "fill" },
  { code: "sealant", label: "Zalivena fisura", category: "existing", surfaces: true, marker: "fill" },
  { code: "crown", label: "Krunica", category: "existing", surfaces: false, marker: "ring" },
  { code: "root_canal", label: "Lečen kanal korena", category: "existing", surfaces: false, marker: "line" },
  // "bridge" is the abutment (code kept for existing records); the pontic has no root, so it is drawn faded.
  { code: "bridge", label: "Most – nosač", category: "existing", surfaces: false, marker: "ring" },
  { code: "bridge_pontic", label: "Most – član", category: "existing", surfaces: false, marker: "pontic" },
  { code: "denture_complete", label: "Totalna proteza", category: "existing", surfaces: false, marker: "denture" },
  { code: "denture_partial", label: "Parcijalna proteza", category: "existing", surfaces: false, marker: "denture" },
  { code: "implant", label: "Implantat", category: "existing", surfaces: false, marker: "implant" },
  { code: "missing", label: "Nedostaje", category: "existing", surfaces: false, marker: "cross" },
  { code: "other_existing", label: "Drugo (u napomeni)", category: "existing", surfaces: true, marker: "dot" },
];

export const FINDING_BY_CODE = Object.fromEntries(FINDINGS.map((f) => [f.code, f])) as Record<string, FindingDef>;

export function findingLabel(code: string): string {
  return FINDING_BY_CODE[code]?.label ?? code;
}

/** Default procedure catalog for new clinics (names only; clinics set prices). Must be reviewed by the clinic. */
export const DEFAULT_PROCEDURES: { name: string; category: string; scope: "tooth" | "mouth" | "general" }[] = [
  { name: "Stomatološki pregled", category: "Dijagnostika", scope: "mouth" },
  { name: "Kontrolni pregled", category: "Dijagnostika", scope: "mouth" },
  { name: "Retroalveolarni snimak", category: "Dijagnostika", scope: "tooth" },
  { name: "Ortopan snimak", category: "Dijagnostika", scope: "mouth" },
  { name: "Lokalna anestezija", category: "Opšte", scope: "general" },
  { name: "Kompozitni ispun – jedna površina", category: "Konzervativa", scope: "tooth" },
  { name: "Kompozitni ispun – dve površine", category: "Konzervativa", scope: "tooth" },
  { name: "Kompozitni ispun – tri i više površina", category: "Konzervativa", scope: "tooth" },
  { name: "Privremeni ispun", category: "Konzervativa", scope: "tooth" },
  { name: "Zalivanje fisura", category: "Preventiva", scope: "tooth" },
  { name: "Lečenje kanala korena – jednokanalni zub", category: "Endodoncija", scope: "tooth" },
  { name: "Lečenje kanala korena – višekanalni zub", category: "Endodoncija", scope: "tooth" },
  { name: "Vađenje zuba", category: "Oralna hirurgija", scope: "tooth" },
  { name: "Hirurško vađenje zuba", category: "Oralna hirurgija", scope: "tooth" },
  { name: "Uklanjanje zubnog kamenca", category: "Parodontologija", scope: "mouth" },
  { name: "Metalokeramička krunica", category: "Protetika", scope: "tooth" },
  { name: "Cirkonijum krunica", category: "Protetika", scope: "tooth" },
  { name: "Ugradnja implantata", category: "Implantologija", scope: "tooth" },
  { name: "Izbeljivanje zuba", category: "Estetika", scope: "mouth" },
];

const TOOTH_TYPES_PERMANENT = ["", "centralni sekutić", "lateralni sekutić", "očnjak", "prvi premolar", "drugi premolar", "prvi molar", "drugi molar", "treći molar"];
const TOOTH_TYPES_PRIMARY = ["", "mlečni centralni sekutić", "mlečni lateralni sekutić", "mlečni očnjak", "prvi mlečni molar", "drugi mlečni molar"];

/** Human-readable tooth name, e.g. 36 → "donji levi prvi molar" (patient's left). */
export function toothName(tooth: number): string {
  const type = (isPrimary(tooth) ? TOOTH_TYPES_PRIMARY : TOOTH_TYPES_PERMANENT)[tooth % 10] ?? "";
  return `${isUpper(tooth) ? "gornji" : "donji"} ${isPatientRight(tooth) ? "desni" : "levi"} ${type}`;
}

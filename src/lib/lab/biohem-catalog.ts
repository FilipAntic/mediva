/**
 * Starting catalogs for a new laboratory, taken from Biohem (`~/workspace/biohem-2/src/types`), so results
 * look the same as before the move. The lab edits them afterwards (Analize i šifarnici).
 *
 * Prices belong to Biohem only: the import writes them into Biohem's own catalog, a new laboratory starts without any.
 *
 * A test type's code is Biohem's `type`, `type:subType` or `type:subType:culture`; the import maps old
 * analyses to test types by this code.
 */

export interface CatalogTestType {
  code: string;
  name: string;
  groupName: string;
  /** RSD, as Biohem charged it. */
  price: number;
  /** Ordered in Biohem's form today; inactive ones exist only for old data. */
  active: boolean;
}

const CULTURE_LABELS = {
  BAK_MIK: "Bakteriološka i Mikološka kultura",
  BAK: "Bakteriološka kultura",
  MIK: "Mikološka kultura",
} as const;
type Culture = keyof typeof CULTURE_LABELS;
const ALL_CULTURES: readonly Culture[] = ["BAK_MIK", "BAK", "MIK"];

/** Biohem prices a swab by culture: two cultures cost 1100, one culture 650. */
const SWAB_PRICE_BY_CULTURE: Record<Culture, number> = { BAK_MIK: 1100, BAK: 650, MIK: 650 };

interface SubType {
  key: string;
  label: string;
  /** Price of the sub-type itself; when absent the price depends on the culture. */
  price?: number;
  cultures?: readonly Culture[];
  active?: boolean;
}

interface TypeDef {
  key: string;
  groupName: string;
  /** Price and label of a type without sub-types. */
  price?: number;
  label?: string;
  subTypes?: readonly SubType[];
}

const TYPES: readonly TypeDef[] = [
  { key: "URINOKULTURA", groupName: "Urinokultura", label: "Urinokultura", price: 900 },
  { key: "DMP", groupName: "DMP", label: "DMP", price: 1800 },
  {
    key: "RESPIRATORNI_BRIS",
    groupName: "Respiratorni brisevi",
    subTypes: [
      { key: "GRLO", label: "Bris grla", cultures: ALL_CULTURES },
      { key: "NOS", label: "Bris nosa", cultures: ALL_CULTURES },
      { key: "JEZIK", label: "Bris jezika", cultures: ALL_CULTURES },
      { key: "SPUTUM", label: "Sputum", cultures: ALL_CULTURES },
      { key: "USNA_DUPLJA", label: "Bris usne duplje", cultures: ALL_CULTURES },
    ],
  },
  {
    key: "PIOKULTURA",
    groupName: "Piokultura",
    subTypes: [
      { key: "D_UVO", label: "Piokultura - Desno uvo", cultures: ALL_CULTURES },
      { key: "L_UVO", label: "Piokultura - Levo uvo", cultures: ALL_CULTURES },
      { key: "D_OKO", label: "Piokultura - Desno oko", cultures: ALL_CULTURES },
      { key: "L_OKO", label: "Piokultura - Levo oko", cultures: ALL_CULTURES },
      { key: "RANE", label: "Piokultura - Rane", cultures: ALL_CULTURES },
      { key: "KOZE", label: "Piokultura - Kože", cultures: ALL_CULTURES },
      { key: "PUNKTAT", label: "Piokultura - Punktat", cultures: ALL_CULTURES },
      { key: "ASPIRAT", label: "Piokultura - Aspirat", cultures: ALL_CULTURES },
      { key: "AKSILA", label: "Piokultura - Aksila", cultures: ALL_CULTURES },
    ],
  },
  {
    key: "STOLICA",
    groupName: "Stolica",
    subTypes: [
      { key: "KORP_KULTURA", label: "Stolica - Koprokultura", price: 1000 },
      { key: "STOLICA_MIK", label: "Stolica - Stolica mikološki", price: 650 },
      { key: "STOLICA_PROTOZOE_PARAZIT", label: "Stolica - Stolica na crevne protozoe i parazite", price: 750 },
      { key: "PERI_ANAL", label: "Stolica - Perianalini bris/otisak", price: 1000 },
      { key: "STOLICA_PARAZIT", label: "Stolica - Stolica na crevne parazite", price: 750, active: false },
      { key: "STOLICA_PROTOZOE", label: "Stolica - Stolica na crevne protozoe", price: 750, active: false },
    ],
  },
  {
    key: "GENITALNI_SEKRETI",
    groupName: "Genitalni sekreti",
    subTypes: [
      { key: "VAG_CERV_BRIS", label: "Genitalni sekreti - Vaginalni/Cervikalni bris", price: 900, cultures: ALL_CULTURES },
      { key: "MIK_UREA", label: "Genitalni sekreti - Mycoplasma/Ureaplasma", price: 2700 },
      { key: "CHLAMYDIA", label: "Genitalni sekreti - Chlamydia trachomatis", price: 1400 },
      { key: "URET_BRIS", label: "Genitalni sekreti - Uretralni bris", price: 1000, cultures: ALL_CULTURES },
      { key: "SK", label: "Genitalni sekreti - Spermokultura", price: 1100, cultures: ALL_CULTURES },
      { key: "UB", label: "Genitalni sekreti - Uretralni bris", price: 1000, cultures: ALL_CULTURES },
      { key: "BV", label: "Genitalni sekreti - Bris vulve", price: 1100, cultures: ALL_CULTURES },
    ],
  },
];

function subTypeEntries(type: TypeDef, sub: SubType): CatalogTestType[] {
  const base = { groupName: type.groupName, active: sub.active ?? true };
  if (!sub.cultures) {
    return [{ ...base, code: `${type.key}:${sub.key}`, name: sub.label, price: sub.price ?? 0 }];
  }
  return sub.cultures.map((culture) => ({
    ...base,
    code: `${type.key}:${sub.key}:${culture}`,
    name: `${sub.label} - ${CULTURE_LABELS[culture]}`,
    price: sub.price ?? SWAB_PRICE_BY_CULTURE[culture],
  }));
}

export const BIOHEM_TEST_TYPES: readonly CatalogTestType[] = TYPES.flatMap((type) =>
  type.subTypes
    ? type.subTypes.flatMap((sub) => subTypeEntries(type, sub))
    : [{ code: type.key, name: type.label ?? type.key, groupName: type.groupName, price: type.price ?? 0, active: true }],
);

/** Biohem's code for an analysis: "TYPE", "TYPE:SUB" or "TYPE:SUB:CULTURE". */
export function biohemTestCode(type: string, subType?: string | null, culture?: string | null): string {
  return [type, subType, culture].filter((part) => part).join(":");
}

export const BIOHEM_ORGANISMS: readonly string[] = [
  "Escherichia coli", "Klebsiella pneumoniae", "Klebsiella spp", "Proteus mirabilis", "Proteus vulgaris",
  "Providencia stuartii", "Morganella morganii", "Salmonella spp.", "Shigella spp.", "Enterococcus faecalis",
  "Staphylococcus aureus", "Staphylococcus epidermidis", "Streptococcus pyogenes", "Streptococcus agalactiae",
  "Streptococcus pneumoniae", "Neisseria gonorrhoeae", "Neisseria meningitidis", "Haemophilus influenzae",
  "Pseudomonas aeruginosa", "Bacillus cereus", "Clostridium difficile", "Corynebacterium diphtheriae",
  "Mycobacterium tuberculosis", "Staphylococcus saprophyticus", "Streptococcus β haemolyticus grupe C",
  "Brucella spp.", "Yersinia enterocolitica", "Vibrio cholerae", "Campylobacter jejuni", "Listeria monocytogenes",
  "Bordetella pertussis", "Legionella pneumophila", "Chlamydia trachomatis", "Mycoplasma pneumoniae",
  "Treponema pallidum", "Borellia burgdorferi", "Leptospira interrogans", "Moraxella catarrhalis",
  "Citrobacter freundii", "Citrobacter spp.", "Enterobacter aerogenes", "Ureaplasma urealyticum",
  "Mycoplasma hominis", "Corynobacterium spp.", "Serratia marcescens", "Acinetobacter baumannii",
].sort((a, b) => a.localeCompare(b, "sr"));

/** Antibiotic classes in the order Biohem prints them on the antibiogram. */
export const BIOHEM_ANTIBIOTIC_GROUPS: readonly { groupName: string; antibiotics: readonly string[] }[] = [
  { groupName: "Penicilini", antibiotics: ["Penicilin G", "Ampicilin", "Amoksicilin", "Amoksicilin sa klavulonskom kiselinom", "Ampicilin sulbaktam", "Piperacilin i tazobaktam"] },
  { groupName: "Cefalosporini I generacija", antibiotics: ["Cefazolin", "Cefaleksin", "Cefadroksil"] },
  { groupName: "Cefalosporini II generacija", antibiotics: ["Cefuroksim", "Cefahlor", "Ceftibuten"] },
  { groupName: "Cefalosporini III generacija", antibiotics: ["Ceftriakson", "Ceftazidim", "Cefotaksim", "Cefiksim", "Cefpodoksim"] },
  { groupName: "Kombinacije III generacija cefalosporina + inhibitor β-laktamaze", antibiotics: ["Ceftazidim / Avibaktam", "Ceftolozan / Tazobaktam"] },
  { groupName: "Cefalosporini IV generacija", antibiotics: ["Cefepim"] },
  { groupName: "Cefalosporini V generacija", antibiotics: ["Ceftarolin", "Ceftobiprol"] },
  { groupName: "Karbapenemi", antibiotics: ["Imipenem", "Meropenem", "Ertapenem", "Doripenem"] },
  { groupName: "Monobaktami", antibiotics: ["Aztreonam"] },
  { groupName: "Makrolidi", antibiotics: ["Eritromicin", "Azitromicin", "Klaritromicin", "Roksitromicin"] },
  { groupName: "Tetraciklini", antibiotics: ["Tetraciklin", "Doksiciklin", "Minociklin", "Tigeciklin"] },
  { groupName: "Aminoglikozidi", antibiotics: ["Gentamicin", "Amikacin", "Tobramicin", "Netilmicin", "Neomicin"] },
  { groupName: "Hloramfenikol", antibiotics: ["Hloramfenikol"] },
  { groupName: "Linkozamidi", antibiotics: ["Klindamicin", "Linkomicin"] },
  { groupName: "Lipopeptidi", antibiotics: ["Daptomicin"] },
  { groupName: "Topikalni antibiotici", antibiotics: ["Mupirocin"] },
  { groupName: "Fluorohinoloni", antibiotics: ["Ciprofloksacin", "Levofloksacin", "Norfloksacin", "Ofloksacin", "Moksifloksacin", "Nitroxolin"] },
  { groupName: "Glikopeptidi", antibiotics: ["Vankomicin", "Teikoplanin", "Dalbavancin"] },
  { groupName: "Polimiksini", antibiotics: ["Polimiksin B", "Colistin"] },
  { groupName: "Nitrofurani", antibiotics: ["Nitrofurantoin"] },
  { groupName: "Oksazolidinoni", antibiotics: ["Linezolid"] },
  { groupName: "Fosfonske kiseline", antibiotics: ["Fosfomicin"] },
  { groupName: "Fuzidinske kiseline", antibiotics: ["Fuzidinska kiselina"] },
  { groupName: "Rifamicini", antibiotics: ["Rifampicin"] },
  { groupName: "Sulfonamidi i trimetoprim", antibiotics: ["Trimetoprim", "Kotrimoksazol"] },
];

const THROAT_BACTERIA = "Aerobnom kultivacijom nisu izolovane patogene bakterije.";
const NO_CANDIDA = "Gljive roda Candida nisu izolovane.";

/** Ready-made comments per test code (Biohem's AnalysisComments). */
export const BIOHEM_COMMENTS: readonly { testCode: string; texts: readonly string[] }[] = [
  { testCode: "RESPIRATORNI_BRIS:GRLO:BAK_MIK", texts: [THROAT_BACTERIA, NO_CANDIDA] },
  ...["GRLO", "NOS", "JEZIK", "SPUTUM"].flatMap((site) => [
    { testCode: `RESPIRATORNI_BRIS:${site}:MIK`, texts: [NO_CANDIDA] },
    { testCode: `RESPIRATORNI_BRIS:${site}:BAK`, texts: [THROAT_BACTERIA] },
  ]),
  {
    testCode: "URINOKULTURA",
    texts: [
      "Sterilan.",
      "Bakterija (npr. Escherichia coli) izolovana u broju >10^5 CFU/ml.",
      "Bakterija (npr. Escherichia coli) izolovana u broju od 10^3 - 10^5 CFU/ml.",
      "Nalaz ukazuje na kontaminaciju uzorka.",
      "Pojedinačna bakterija izolovana u malom broju (npr. <10^3 CFU/ml).",
    ],
  },
];

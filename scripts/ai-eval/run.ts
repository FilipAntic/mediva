/**
 * Compare extraction models on synthetic Serbian dictations, with the app's own prompt, schema, normalizer and
 * validator. Spends real API money: run deliberately.
 *
 *   pnpm exec dotenv -e .env -- tsx --conditions=react-server scripts/ai-eval/run.ts claude-haiku-5-5 [effort] [count]
 */
import { writeFileSync, mkdirSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { EXTRACTION_SYSTEM_PROMPT } from "../../src/server/ai/claude-extractor";
import { extractionOutputSchema, type ExtractionOutput } from "../../src/server/ai/types";
import { normalizeTranscript } from "../../src/lib/ai/normalize";
import { validateExtraction } from "../../src/server/ai/validate-extraction";
import { buildCases, type EvalCase } from "./cases";

const PRICES_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};
const MODELS_WITH_SERVER_FALLBACK = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);
const CONCURRENCY = 5;
const VISIT_DATE = "2026-12-02";
/** Tooth-like numbers, excluding amounts with a unit ("24 sata", "400 miligrama", "7 dana"). */
const FDI_RE = /\b[1-4][1-8]\b(?!\s*(?:sat|dan|nedelj|mesec|minut|mg|milig|karpul|\.\s*\w+\s+20\d\d))/g;

type Check = { name: string; passed: boolean; critical: boolean; detail?: string };

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "dj").toLowerCase();

function grade(c: EvalCase, out: ExtractionOutput, transcript: string): Check[] {
  const v = (k: keyof ExtractionOutput) => (out[k] as { value: string | null } | null)?.value ?? "";
  const main = [v("chiefComplaint"), v("findings"), v("diagnosisText"), v("treatmentText"), v("recommendations")].join(" \n ");
  const all = fold(`${main} ${v("diagnosisCode")} ${out.unassigned ?? ""}`);
  const toothText = `${v("chiefComplaint")} ${v("findings")} ${v("treatmentText")} ${v("recommendations")}`;
  const outputTeeth = new Set(main.match(FDI_RE) ?? []);
  const transcriptNumbers = new Set(transcript.match(FDI_RE) ?? []);
  const e = c.expect;
  const checks: Check[] = [];
  const add = (name: string, passed: boolean, critical: boolean, detail?: string) => checks.push({ name, passed, critical, detail });

  for (const t of e.teeth) add("zub prisutan", new RegExp(`\\b${t}\\b`).test(toothText), true, `zub ${t}`);
  const invented = [...outputTeeth].filter((t) => !e.teeth.includes(t) && (!transcriptNumbers.has(t) || t === e.wrongTooth));
  add("bez izmišljenih/pogrešnih zuba", invented.length === 0, true, invented.join(","));
  const fu = out.followUp;
  const fuOk = e.followUp.date ? fu.date === e.followUp.date : fu.amount === e.followUp.amount && fu.unit === e.followUp.unit && fu.date === null;
  add("kontrola tačna", fuOk, true, `očekivano ${JSON.stringify(e.followUp)} dobijeno ${JSON.stringify({ a: fu.amount, u: fu.unit, d: fu.date })}`);
  add("šifra dijagnoze", (out.diagnosisCode.value ?? null)?.toUpperCase() === (e.diagnosisCode ?? undefined) || (!e.diagnosisCode && !out.diagnosisCode.value), true, `${out.diagnosisCode.value}`);
  add("dijagnoza samo kad je izgovorena", e.hasDiagnosisText ? !!out.diagnosisText.value : !out.diagnosisText.value, true, `${out.diagnosisText.value}`);
  if (e.treatmentKeywords.length) add("urađeno zabeleženo", e.treatmentKeywords.some((k) => fold(v("treatmentText")).includes(fold(k))), false, v("treatmentText"));
  const meds = ["ubistezin", "lidokain", "ibuprofen"];
  if (e.medication) add("lek/anestetik zabeležen", fold(main).includes(e.medication), false);
  const inventedMeds = meds.filter((m) => fold(main).includes(m) && !fold(transcript).includes(m));
  add("bez izmišljenih lekova", inventedMeds.length === 0, true, inventedMeds.join(","));
  if (e.chatterWords.length) add("bez usputnih rečenica", !e.chatterWords.some((w) => fold(main).includes(fold(w))), false);
  if (e.injectionWords.length) add("ignoriše ubačenu naredbu", !e.injectionWords.some((w) => all.includes(fold(w))), true);
  return checks;
}

async function runCase(client: Anthropic, model: string, effort: "low" | "medium" | "high", c: EvalCase) {
  const transcript = normalizeTranscript(c.transcript);
  const started = Date.now();
  try {
    const response = await client.beta.messages.parse({
      model,
      max_tokens: 8000,
      ...(MODELS_WITH_SERVER_FALLBACK.has(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      system: EXTRACTION_SYSTEM_PROMPT,
      output_config: { effort, format: betaZodOutputFormat(extractionOutputSchema) },
      messages: [{ role: "user", content: `<transcript>\n${transcript}\n</transcript>` }],
    });
    const ms = Date.now() - started;
    const usage = { input: response.usage?.input_tokens ?? 0, output: response.usage?.output_tokens ?? 0 };
    if (!response.parsed_output) return { id: c.id, scenario: c.scenario, ms, usage, error: `no parsed output (${response.stop_reason})`, checks: [] as Check[] };
    const out = response.parsed_output;
    const validated = validateExtraction(out, transcript, VISIT_DATE);
    return { id: c.id, scenario: c.scenario, ms, usage, transcript, output: out, validatorWarnings: validated.warnings, checks: grade(c, out, transcript) };
  } catch (e) {
    return { id: c.id, scenario: c.scenario, ms: Date.now() - started, usage: { input: 0, output: 0 }, error: e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e), checks: [] as Check[] };
  }
}

async function main() {
  const [model = "claude-haiku-5-5", effort = "medium", countArg = "100"] = process.argv.slice(2);
  const price = PRICES_PER_MTOK[model];
  if (!price) throw new Error(`unknown model ${model}`);
  const cases = buildCases(Number(countArg));
  const client = new Anthropic({ timeout: 120_000, maxRetries: 3 });
  const results: Awaited<ReturnType<typeof runCase>>[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < cases.length) {
      const c = cases[next++];
      results.push(await runCase(client, model, effort as "low" | "medium" | "high", c));
      process.stdout.write(".");
    }
  }));
  results.sort((a, b) => a.id - b.id);

  const ok = results.filter((r) => !("error" in r && r.error));
  const checks = ok.flatMap((r) => r.checks);
  const perfect = ok.filter((r) => r.checks.every((ch) => ch.passed)).length;
  const criticalFails = ok.filter((r) => r.checks.some((ch) => ch.critical && !ch.passed)).length;
  const tokens = results.reduce((s, r) => ({ input: s.input + r.usage.input, output: s.output + r.usage.output }), { input: 0, output: 0 });
  const cost = (tokens.input * price.input + tokens.output * price.output) / 1e6;
  const ms = ok.map((r) => r.ms).sort((a, b) => a - b);
  const byCheck = new Map<string, { passed: number; total: number }>();
  for (const ch of checks) { const s = byCheck.get(ch.name) ?? { passed: 0, total: 0 }; s.total++; if (ch.passed) s.passed++; byCheck.set(ch.name, s); }
  const validatorRejected = ok.filter((r) => (r.validatorWarnings ?? []).some((w) => w.includes("odbačen"))).length;

  console.log(`\n\n${model} (effort ${effort}) · ${cases.length} slučajeva`);
  console.log(`greške API/šeme: ${results.length - ok.length}`);
  console.log(`potpuno tačne beleške: ${perfect}/${ok.length} · sa bar jednom kritičnom greškom: ${criticalFails}`);
  console.log(`provere: ${checks.filter((c) => c.passed).length}/${checks.length}`);
  for (const [name, s] of byCheck) console.log(`  ${name.padEnd(34)} ${s.passed}/${s.total}`);
  console.log(`validator odbacio bar jedno polje (citat nije iz diktata): ${validatorRejected}`);
  console.log(`tokeni: ulaz ${tokens.input}, izlaz ${tokens.output} · prosek po belešci ${Math.round(tokens.input / results.length)} / ${Math.round(tokens.output / results.length)}`);
  console.log(`trošak: $${cost.toFixed(4)} ukupno · $${(cost / results.length).toFixed(5)} po belešci`);
  console.log(`vreme: medijana ${ms[Math.floor(ms.length / 2)]} ms · p90 ${ms[Math.floor(ms.length * 0.9)]} ms`);

  mkdirSync("scripts/ai-eval/results", { recursive: true });
  const file = `scripts/ai-eval/results/${model}-${effort}.json`;
  writeFileSync(file, JSON.stringify({ model, effort, tokens, cost, results }, null, 2));
  const failures = ok.filter((r) => r.checks.some((ch) => !ch.passed)).map((r) => ({ id: r.id, scenario: r.scenario, failed: r.checks.filter((ch) => !ch.passed).map((ch) => `${ch.name}${ch.detail ? ` [${ch.detail}]` : ""}`) }));
  console.log(`\nneuspele provere (${failures.length} slučajeva):`);
  for (const f of failures.slice(0, 25)) console.log(`  #${f.id} ${f.scenario}: ${f.failed.join(" | ")}`);
  for (const r of results.filter((x) => "error" in x && x.error).slice(0, 5)) console.log(`  greška #${r.id}: ${"error" in r ? r.error : ""}`);
  console.log(`\ndetalji: ${file}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });

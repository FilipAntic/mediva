"use client";

import { useMemo, useState } from "react";
import { ActionForm, FormMessage, SubmitButton, useFormCtx } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";
import {
  FINDINGS, FINDING_BY_CODE, PERMANENT_LOWER, PERMANENT_UPPER, PRIMARY_LOWER, PRIMARY_UPPER, SURFACES,
  findingLabel, formatSurfaces, surfaceLabel, surfaceName, toothName, isPrimary, type Surface,
} from "@/lib/dental";
import { CHART_COLORS, ToothGlyph, type ToothMark } from "./tooth";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export interface ChartEntry {
  id: string;
  toothNumber: number;
  surfaces: string[];
  category: "condition" | "existing";
  finding: string;
  note: string | null;
  status: "active" | "resolved" | "entered_in_error";
  statusReason: string | null;
  recordedAt: string;
  recordedBy: string;
}
export interface ChartPlanItem { id: string; toothNumber: number; surfaces: string[]; description: string; status: string; planTitle: string }
export interface ChartTreatment { id: string; toothNumber: number; surfaces: string[]; description: string; performedAt: string }

type Dentition = "permanent" | "primary" | "mixed";

const STATUS_LABEL: Record<string, string> = { planned: "planirano", in_progress: "u toku", postponed: "odloženo" };

function Legend() {
  const items: [string, string][] = [
    [CHART_COLORS.condition, "Nalaz (npr. karijes)"],
    [CHART_COLORS.existing, "Postojeći rad"],
    [CHART_COLORS.planned, "Planirano"],
    [CHART_COLORS.completed, "Urađeno u ordinaciji"],
  ];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map(([c, l]) => (
        <li key={l} className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: c }} aria-hidden />{l}</li>
      ))}
    </ul>
  );
}

function SurfacePicker({ tooth }: { tooth: number }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-slate-700">Površine</legend>
      <div className="flex flex-wrap gap-1.5">
        {SURFACES.map((s) => (
          <label key={s} className="cursor-pointer" title={surfaceName(s, tooth)}>
            <input type="checkbox" name="surfaces[]" value={s} className="peer sr-only" />
            <span className="flex h-8 min-w-8 items-center justify-center rounded-md border border-slate-300 px-2 text-sm font-medium text-slate-700 peer-checked:border-teal-700 peer-checked:bg-teal-700 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600">
              {surfaceLabel(s, tooth)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AddFindingForm({ tooth, action }: { tooth: number; action: Action }) {
  const [finding, setFinding] = useState("caries");
  const def = FINDING_BY_CODE[finding];
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-3" key={tooth}>
      <input type="hidden" name="toothNumber" value={tooth} />
      <div className="space-y-1.5">
        <label htmlFor="finding" className="block text-sm font-medium text-slate-700">Nalaz</label>
        <select id="finding" name="finding" value={finding} onChange={(e) => setFinding(e.target.value)} className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm">
          <optgroup label="Trenutni nalaz">
            {FINDINGS.filter((f) => f.category === "condition").map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
          </optgroup>
          <optgroup label="Postojeći rad / stanje">
            {FINDINGS.filter((f) => f.category === "existing").map((f) => <option key={f.code} value={f.code}>{f.label}</option>)}
          </optgroup>
        </select>
      </div>
      {def?.surfaces && <SurfacePicker tooth={tooth} />}
      <div className="space-y-1.5">
        <label htmlFor="note" className="block text-sm font-medium text-slate-700">Napomena</label>
        <input id="note" name="note" maxLength={500} className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm" />
      </div>
      <FormMessage />
      <SubmitButton size="sm">Upiši nalaz</SubmitButton>
    </ActionForm>
  );
}

function EntryStatusButtons({ action }: { action: Action }) {
  const [mode, setMode] = useState<"idle" | "error">("idle");
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2">
      {mode === "idle" ? (
        <>
          <ActionForm action={action}>
            <input type="hidden" name="status" value="resolved" />
            <SubmitButton variant="ghost" size="sm" pendingText="…" className="h-7 px-2 text-xs">Više nije prisutno</SubmitButton>
          </ActionForm>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-red-700" onClick={() => setMode("error")}>Uneto greškom</Button>
        </>
      ) : (
        <ActionForm action={action} className="flex w-full flex-wrap items-center gap-2">
          <input type="hidden" name="status" value="entered_in_error" />
          <input name="reason" required placeholder="Razlog ispravke" aria-label="Razlog ispravke" className="h-8 flex-1 rounded-md border border-slate-300 px-2 text-xs" />
          <SubmitButton variant="danger-outline" size="sm" pendingText="…" className="h-8 text-xs">Potvrdi</SubmitButton>
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setMode("idle")}>Odustani</Button>
          <InlineError />
        </ActionForm>
      )}
    </div>
  );
}

function InlineError() {
  const { state } = useFormCtx();
  return state.status === "error" ? <span className="w-full text-xs text-red-600">{state.fieldErrors?.reason ?? state.message}</span> : null;
}

const fmt = (iso: string) => new Intl.DateTimeFormat("sr-Latn-RS", { day: "numeric", month: "numeric", year: "numeric" }).format(new Date(iso));

export function Odontogram({
  entries,
  planItems,
  treatments,
  canWrite,
  addAction,
  statusActions,
  defaultDentition,
}: {
  entries: ChartEntry[];
  planItems: ChartPlanItem[];
  treatments: ChartTreatment[];
  canWrite: boolean;
  addAction: Action;
  statusActions: Record<string, Action>;
  defaultDentition: Dentition;
}) {
  const [dentition, setDentition] = useState<Dentition>(defaultDentition);
  const [selected, setSelected] = useState<number | null>(null);

  const marksByTooth = useMemo(() => {
    const map = new Map<number, ToothMark[]>();
    const add = (t: number, m: ToothMark) => map.set(t, [...(map.get(t) ?? []), m]);
    for (const e of entries) if (e.status === "active") add(e.toothNumber, { layer: e.category, surfaces: e.surfaces, finding: e.finding });
    for (const p of planItems) add(p.toothNumber, { layer: "planned", surfaces: p.surfaces });
    for (const t of treatments) add(t.toothNumber, { layer: "completed", surfaces: t.surfaces });
    return map;
  }, [entries, planItems, treatments]);

  const rows: number[][] =
    dentition === "permanent" ? [PERMANENT_UPPER, PERMANENT_LOWER]
    : dentition === "primary" ? [PRIMARY_UPPER, PRIMARY_LOWER]
    : [PERMANENT_UPPER, PRIMARY_UPPER, PRIMARY_LOWER, PERMANENT_LOWER];

  const toothButton = (t: number, labelBelow: boolean) => {
    const marks = marksByTooth.get(t) ?? [];
    const label = <span className={cn("text-[11px] font-medium tabular-nums", selected === t ? "text-teal-700" : "text-slate-500")}>{t}</span>;
    return (
      <button
        key={t}
        type="button"
        onClick={() => setSelected(t)}
        aria-pressed={selected === t}
        aria-label={`Zub ${t}, ${toothName(t)}${marks.length ? `, ${marks.length} oznaka` : ""}`}
        className={cn("flex flex-col items-center gap-0.5 rounded-md p-0.5 hover:bg-teal-50 focus-visible:outline-2", isPrimary(t) ? "w-10" : "w-12")}
      >
        {!labelBelow && label}
        <span className={isPrimary(t) ? "size-9" : "size-11"}><ToothGlyph tooth={t} marks={marks} selected={selected === t} /></span>
        {labelBelow && label}
      </button>
    );
  };

  const sel = selected;
  const selEntries = sel ? entries.filter((e) => e.toothNumber === sel) : [];
  const active = selEntries.filter((e) => e.status === "active");
  const history = selEntries.filter((e) => e.status !== "active");
  const selPlan = sel ? planItems.filter((p) => p.toothNumber === sel) : [];
  const selDone = sel ? treatments.filter((t) => t.toothNumber === sel) : [];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
      <Card>
        <CardHeader
          title="Zubni status"
          description="FDI numeracija · prikaz iz ugla stomatologa (desna strana pacijenta levo)"
          actions={
            <div className="flex rounded-lg border border-slate-200 p-0.5 text-sm" role="group" aria-label="Denticija">
              {(["permanent", "mixed", "primary"] as Dentition[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDentition(d)}
                  aria-pressed={dentition === d}
                  className={cn("rounded-md px-2.5 py-1 font-medium", dentition === d ? "bg-teal-700 text-white" : "text-slate-600 hover:bg-slate-50")}
                >
                  {d === "permanent" ? "Stalni" : d === "primary" ? "Mlečni" : "Mešoviti"}
                </button>
              ))}
            </div>
          }
        />
        <CardBody className="space-y-4">
          <div className="overflow-x-auto">
            <div className="mx-auto w-fit space-y-2">
              {rows.map((row, i) => {
                const upperRow = i < rows.length / 2;
                const half = row.length / 2;
                return (
                  <div key={i} className={cn("flex items-end justify-center", !upperRow && "items-start", i === rows.length / 2 && "border-t-2 border-dashed border-slate-200 pt-2")}>
                    <div className="flex">{row.slice(0, half).map((t) => toothButton(t, !upperRow))}</div>
                    <div className="mx-1 w-px self-stretch bg-slate-300" aria-hidden />
                    <div className="flex">{row.slice(half).map((t) => toothButton(t, !upperRow))}</div>
                  </div>
                );
              })}
            </div>
          </div>
          <Legend />
        </CardBody>
      </Card>

      <Card className="h-fit">
        {sel === null ? (
          <CardBody>
            <p className="text-sm text-slate-500">Izaberite zub da biste videli istoriju i upisali nalaz.</p>
          </CardBody>
        ) : (
          <>
            <CardHeader title={`Zub ${sel}`} description={toothName(sel)} />
            <CardBody className="space-y-5">
              <section>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Aktivni nalazi</h3>
                {active.length === 0 ? (
                  <p className="text-sm text-slate-400">Nema upisanih nalaza.</p>
                ) : (
                  <ul className="space-y-2">
                    {active.map((e) => (
                      <li key={e.id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[e.category] }} aria-hidden />
                          <span className="font-medium">{findingLabel(e.finding)}</span>
                          {e.surfaces.length > 0 && <span className="font-mono text-xs text-slate-500">{formatSurfaces(e.surfaces, sel)}</span>}
                        </div>
                        {e.note && <p className="mt-0.5 text-slate-600">{e.note}</p>}
                        <p className="mt-0.5 text-xs text-slate-400">{fmt(e.recordedAt)} · {e.recordedBy}</p>
                        {canWrite && statusActions[e.id] && <EntryStatusButtons action={statusActions[e.id]} />}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {(selPlan.length > 0 || selDone.length > 0) && (
                <section>
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Terapija</h3>
                  <ul className="space-y-1.5 text-sm">
                    {selPlan.map((p) => (
                      <li key={p.id} className="flex gap-2">
                        <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS.planned }} aria-hidden />
                        <span>{p.description} {p.surfaces.length > 0 && <span className="font-mono text-xs text-slate-500">{formatSurfaces(p.surfaces, sel)}</span>} <span className="text-xs text-slate-500">({STATUS_LABEL[p.status] ?? p.status} · {p.planTitle})</span></span>
                      </li>
                    ))}
                    {selDone.map((t) => (
                      <li key={t.id} className="flex gap-2">
                        <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS.completed }} aria-hidden />
                        <span>{t.description} {t.surfaces.length > 0 && <span className="font-mono text-xs text-slate-500">{formatSurfaces(t.surfaces, sel)}</span>} <span className="text-xs text-slate-500">({fmt(t.performedAt)})</span></span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {canWrite && (
                <section className="border-t border-slate-100 pt-4">
                  <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Novi nalaz</h3>
                  <AddFindingForm tooth={sel} action={addAction} />
                </section>
              )}

              {history.length > 0 && (
                <details className="border-t border-slate-100 pt-3">
                  <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-slate-500">Istorija ({history.length})</summary>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {history.map((e) => (
                      <li key={e.id} className="text-slate-500">
                        <span className={cn(e.status === "entered_in_error" && "line-through")}>{findingLabel(e.finding)} {formatSurfaces(e.surfaces, sel)}</span>
                        <span className="block text-xs">
                          {fmt(e.recordedAt)} · {e.status === "resolved" ? "više nije prisutno" : `uneto greškom: ${e.statusReason ?? ""}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </CardBody>
          </>
        )}
      </Card>
    </div>
  );
}

export type { Surface };

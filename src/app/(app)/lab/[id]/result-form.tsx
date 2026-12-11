"use client";

import { useState } from "react";
import { ChevronRight, Plus, Search, Trash2 } from "lucide-react";
import { ActionForm, FormMessage, SubmitButton, inputBase } from "@/components/form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { saveLabResultAction } from "../actions";

type Susceptibility = "R" | "I" | "S";

interface IsolateState {
  organismName: string;
  colonyCount: string;
  values: Record<string, Susceptibility>;
}

export interface ResultFormProps {
  protocolId: string;
  analysisId: string;
  initial: {
    result: "negative" | "positive" | null;
    comment: string;
    directive: string;
    isolates: { organismName: string; colonyCount: string | null; susceptibilities: { antibioticName: string; value: Susceptibility }[] }[];
  };
  organisms: string[];
  antibioticGroups: { groupName: string; names: string[] }[];
  comments: string[];
}

const COLONY_COUNTS = [">10^5 CFU/ml", "10^3 - 10^5 CFU/ml", "<10^3 CFU/ml"];
const VALUE_STYLE: Record<Susceptibility, string> = {
  R: "bg-red-700 text-white border-red-700",
  I: "bg-amber-100 text-amber-900 border-amber-600",
  S: "bg-teal-700 text-white border-teal-700",
};
const MAX_ISOLATES = 5;

/** Old results may name antibiotics the catalog no longer has: they are shown under "Ostalo" so nothing is lost. */
function groupsWithLegacy(groups: ResultFormProps["antibioticGroups"], isolates: IsolateState[]) {
  const known = new Set(groups.flatMap((g) => g.names));
  const extra = [...new Set(isolates.flatMap((i) => Object.keys(i.values)))].filter((n) => !known.has(n));
  return extra.length ? [...groups, { groupName: "Ostalo", names: extra }] : groups;
}

export function ResultForm({ protocolId, analysisId, initial, organisms, antibioticGroups, comments }: ResultFormProps) {
  const [result, setResult] = useState(initial.result);
  const [comment, setComment] = useState(initial.comment);
  const [directive, setDirective] = useState(initial.directive);
  const [isolates, setIsolates] = useState<IsolateState[]>(
    initial.isolates.map((i) => ({
      organismName: i.organismName,
      colonyCount: i.colonyCount ?? "",
      values: Object.fromEntries(i.susceptibilities.map((s) => [s.antibioticName, s.value])),
    })),
  );
  const listId = `organisms-${analysisId}`;
  const countId = `counts-${analysisId}`;

  const updateIsolate = (index: number, change: Partial<IsolateState>) =>
    setIsolates((prev) => prev.map((iso, i) => (i === index ? { ...iso, ...change } : iso)));
  const toggleValue = (index: number, antibiotic: string, value: Susceptibility) =>
    setIsolates((prev) =>
      prev.map((iso, i) => {
        if (i !== index) return iso;
        const values = { ...iso.values };
        if (values[antibiotic] === value) delete values[antibiotic];
        else values[antibiotic] = value;
        return { ...iso, values };
      }),
    );

  const payload = JSON.stringify({
    result,
    comment,
    directive,
    isolates: result === "positive"
      ? isolates.map((iso) => ({
          organismName: iso.organismName,
          colonyCount: iso.colonyCount,
          susceptibilities: Object.entries(iso.values).map(([antibioticName, value]) => ({ antibioticName, value })),
        }))
      : [],
  });

  return (
    <ActionForm action={saveLabResultAction.bind(null, protocolId, analysisId)} className="space-y-4">
      <input type="hidden" name="payload" value={payload} />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-sm font-medium text-slate-700">Rezultat</legend>
        {(["negative", "positive"] as const).map((r) => (
          <label key={r} className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium", result === r ? "border-teal-700 bg-teal-50 text-teal-900" : "border-slate-300")}>
            <input type="radio" name={`result-${analysisId}`} checked={result === r} onChange={() => setResult(r)} className="size-4 text-teal-700" />
            {r === "negative" ? "Negativan" : "Pozitivan"}
          </label>
        ))}
      </fieldset>

      {result === "positive" && (
        <div className="space-y-4">
          <datalist id={listId}>{organisms.map((o) => <option key={o} value={o} />)}</datalist>
          <datalist id={countId}>{COLONY_COUNTS.map((c) => <option key={c} value={c} />)}</datalist>
          {isolates.map((iso, index) => (
            <div key={index} className="space-y-3 rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-56 flex-1 text-xs font-medium text-slate-600">
                  Izolat {index + 1}: bakterija
                  <input list={listId} value={iso.organismName} onChange={(e) => updateIsolate(index, { organismName: e.target.value })} className={cn(inputBase, "mt-1")} />
                </label>
                <label className="w-48 text-xs font-medium text-slate-600">
                  Broj kolonija
                  <input list={countId} value={iso.colonyCount} onChange={(e) => updateIsolate(index, { colonyCount: e.target.value })} className={cn(inputBase, "mt-1")} />
                </label>
                <Button variant="ghost" size="icon" aria-label={`Ukloni izolat ${index + 1}`} onClick={() => setIsolates((prev) => prev.filter((_, i) => i !== index))}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
              <Antibiogram
                groups={groupsWithLegacy(antibioticGroups, isolates)}
                values={iso.values}
                onToggle={(name, v) => toggleValue(index, name, v)}
                label={`Izolat ${index + 1}`}
              />
            </div>
          ))}
          {isolates.length < MAX_ISOLATES && (
            <Button variant="secondary" onClick={() => setIsolates((prev) => [...prev, { organismName: "", colonyCount: "", values: {} }])}>
              <Plus aria-hidden />Dodaj izolat
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="text-xs font-medium text-slate-600">
          Komentar
          {comments.length > 0 && (
            <select value="" onChange={(e) => e.target.value && setComment((c) => (c ? `${c}\n${e.target.value}` : e.target.value))} className={cn(inputBase, "mt-1")} aria-label="Ubaci gotov komentar">
              <option value="">Ubaci gotov komentar…</option>
              {comments.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} className={cn(inputBase, "mt-1")} />
        </label>
        <label className="text-xs font-medium text-slate-600">
          Direktiva
          <textarea value={directive} onChange={(e) => setDirective(e.target.value)} rows={3} className={cn(inputBase, "mt-1")} />
        </label>
      </div>
      <FormMessage />
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="intent" value="finish" disabled={!result} pendingText="Čuvanje…">Sačuvaj i završi</SubmitButton>
        <SubmitButton variant="secondary" disabled={!result} pendingText="Čuvanje…">Sačuvaj</SubmitButton>
      </div>
      <p className="text-xs text-slate-500">„Sačuvaj i završi” označava analizu kao gotovu. Kad su sve analize gotove, nalaz je spreman.</p>
    </ActionForm>
  );
}

/**
 * R/I/S per antibiotic. Classes are folded, except the ones that already have values; the search shows matching
 * antibiotics from every class, so a technician types "cipro" instead of scrolling through 70 drugs.
 */
function Antibiogram({ groups, values, onToggle, label }: {
  groups: { groupName: string; names: string[] }[];
  values: Record<string, Susceptibility>;
  onToggle: (antibiotic: string, value: Susceptibility) => void;
  label: string;
}) {
  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();
  const entered = Object.keys(values).length;
  const row = (name: string) => (
    <div key={name} className="flex items-center gap-1.5 py-0.5">
      <span className="flex-1 text-sm">{name}</span>
      {(["R", "I", "S"] as const).map((v) => (
        <button
          key={v} type="button" aria-pressed={values[name] === v} aria-label={`${name}: ${v}`}
          onClick={() => onToggle(name, v)}
          className={cn("size-8 rounded-md border text-xs font-bold", values[name] === v ? VALUE_STYLE[v] : "border-slate-200 text-slate-400 hover:border-slate-400")}
        >
          {v}
        </button>
      ))}
    </div>
  );
  const matches = needle ? groups.flatMap((g) => g.names.filter((n) => n.toLowerCase().includes(needle))) : [];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">Antibiogram <span className="font-normal text-slate-500">· uneto {entered}</span></p>
        <p className="text-xs text-slate-500">R rezistentan · I intermedijaran · S osetljiv · ponovni klik briše</p>
      </div>
      <label className="relative block max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Traži antibiotik, npr. cipro" aria-label={`${label}: traži antibiotik`} className={cn(inputBase, "pl-9")} />
      </label>
      {needle ? (
        <div className="rounded-lg border border-slate-200 p-2">
          {matches.length ? matches.map(row) : <p className="px-1 py-2 text-sm text-slate-500">Nema antibiotika „{search}”.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {groups.map((g) => {
            const count = g.names.filter((n) => values[n]).length;
            return (
              <details key={g.groupName} open={count > 0} className="group rounded-lg border border-slate-200 px-2 py-1">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden />
                  <span className="flex-1">{g.groupName}</span>
                  <span className={count ? "rounded-full bg-teal-50 px-2 text-teal-800" : "text-slate-400"}>{count}/{g.names.length}</span>
                </summary>
                <div className="pb-1">{g.names.map(row)}</div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}

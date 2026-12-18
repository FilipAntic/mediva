"use client";

import { useMemo, useState } from "react";
import { formatTestPrice } from "@/lib/lab/test-price";

export interface TestTypeOption {
  id: string;
  name: string;
  groupName: string;
  price: string | null;
}

/** Searchable, grouped checklist of analyses with prices (new protocol, "Dodaj analize"). */
export function TestTypePicker({ testTypes, selected, onToggle }: {
  testTypes: TestTypeOption[];
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
}) {
  const [filter, setFilter] = useState("");
  const groups = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const byGroup = new Map<string, TestTypeOption[]>();
    for (const t of testTypes) {
      if (needle && !t.name.toLowerCase().includes(needle)) continue;
      byGroup.set(t.groupName, [...(byGroup.get(t.groupName) ?? []), t]);
    }
    return [...byGroup.entries()];
  }, [testTypes, filter]);

  return (
    <div className="space-y-4">
      <input
        type="search" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Pretraga analiza" placeholder="Pretraga analiza"
        className="block h-11 w-full max-w-md rounded-xl border border-slate-300 px-3 text-base shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
      />
      {groups.length === 0 && <p className="text-sm text-slate-500">Nema analize za „{filter}”.</p>}
      {groups.map(([groupName, items]) => (
        <fieldset key={groupName}>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{groupName}</legend>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {items.map((t) => (
              <label key={t.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" checked={selected.has(t.id)} onChange={() => onToggle(t.id)} className="size-4 rounded border-slate-300 text-teal-700" />
                <span className="flex-1">{t.name}</span>
                <span className="tabular-nums text-slate-500">{formatTestPrice(t.price)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

/** Selection state for the picker. */
export function useSelection() {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return { selected, toggle, clear: () => setSelected(new Set()) };
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Which location this browser works at. Controlled and submitted by hand: a plain form action would be reset
 * by React after submitting, so the select jumped back to the old location although the switch had worked.
 */
export function LocationSwitcher({ locations, current, action }: {
  locations: { id: string; name: string }[];
  current: string;
  action: (fd: FormData) => Promise<void>;
}) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [serverValue, setServerValue] = useState(current);
  const [isPending, startTransition] = useTransition();
  // The server's location changed (e.g. switched in another tab): follow it.
  if (current !== serverValue) {
    setServerValue(current);
    setValue(current);
  }

  function choose(locationId: string) {
    setValue(locationId);
    const fd = new FormData();
    fd.set("locationId", locationId);
    startTransition(async () => {
      await action(fd);
      router.refresh();
    });
  }

  return (
    <form action={action} className="px-2">
      <label className="mb-1 block text-xs font-medium text-slate-500">
        Lokacija
        <select
          name="locationId" value={value} onChange={(e) => choose(e.target.value)} aria-busy={isPending}
          className="mt-1 h-10 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-sm font-medium text-slate-900 disabled:opacity-60"
        >
          {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>
      <noscript><button type="submit" className="mt-1 text-xs">Promeni</button></noscript>
    </form>
  );
}

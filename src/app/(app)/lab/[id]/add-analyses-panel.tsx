"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import { TestTypePicker, useSelection, type TestTypeOption } from "@/components/lab/test-type-picker";
import type { ActionState } from "@/lib/action-state";

/** "Dodaj analize": opens the same picker as a new protocol, for several analyses at once. */
export function AddAnalysesPanel({ action, testTypes }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; testTypes: TestTypeOption[] }) {
  const [open, setOpen] = useState(false);
  const { selected, toggle, clear } = useSelection();
  const close = () => {
    clear();
    setOpen(false);
  };
  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}><Plus aria-hidden />Dodaj analize</Button>;
  return (
    <div className="w-full rounded-2xl border border-teal-200 bg-teal-50/40 p-4">
      <ActionForm action={action} onSuccess={close} className="space-y-4">
        {[...selected].map((id) => <input key={id} type="hidden" name="testTypeIds[]" value={id} />)}
        <TestTypePicker testTypes={testTypes} selected={selected} onToggle={toggle} />
        <FormMessage />
        <div className="flex gap-2">
          <SubmitButton disabled={selected.size === 0}>Dodaj{selected.size ? ` (${selected.size})` : ""}</SubmitButton>
          <Button variant="ghost" onClick={close}>Odustani</Button>
        </div>
      </ActionForm>
    </div>
  );
}

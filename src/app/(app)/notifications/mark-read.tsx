"use client";

import { ActionForm, SubmitButton } from "@/components/form";
import { markReadAction } from "./actions";

export function MarkRead() {
  return (
    <ActionForm action={markReadAction}>
      <SubmitButton variant="secondary" size="sm" pendingText="…">Označi sve kao pročitano</SubmitButton>
    </ActionForm>
  );
}

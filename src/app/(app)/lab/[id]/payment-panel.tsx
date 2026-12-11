"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PaymentForm } from "../../patients/[id]/finance/payment-form";
import type { ActionState } from "@/lib/action-state";

/** "Naplati" opens the payment form only when needed. */
export function PaymentPanel({ action, today, suggested, labProtocolId }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  today: string;
  suggested: string;
  labProtocolId: string;
}) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button className="w-full" onClick={() => setOpen(true)}>Naplati</Button>;
  return (
    <div className="space-y-2">
      <PaymentForm action={action} today={today} suggested={suggested} labProtocolId={labProtocolId} />
      <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Zatvori</Button>
    </div>
  );
}

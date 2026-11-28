"use client";

import { Printer } from "lucide-react";
import { Button } from "./ui/button";

export function PrintButton() {
  return <Button variant="secondary" size="sm" className="print:hidden" onClick={() => window.print()}><Printer aria-hidden />Štampaj</Button>;
}

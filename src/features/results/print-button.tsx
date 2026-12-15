"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the browser print dialog; "Save as PDF" is a destination there. Chrome around the page is hidden by the print styles. */
export function PrintButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <Button type="button" onClick={() => window.print()} className="no-print">
      <Printer className="size-4" aria-hidden /> {label}
    </Button>
  );
}

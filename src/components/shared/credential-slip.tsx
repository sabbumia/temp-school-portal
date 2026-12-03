"use client";

import { useState } from "react";
import { Check, Copy, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Shows a temporary password exactly once (blueprint 4.5: "passwords never shown
 * after creation"). It lives only in component state: closing the dialog or
 * refreshing discards it, and the server cannot show it again.
 */
export function CredentialSlip({
  username,
  password,
  note,
}: {
  username: string;
  password: string;
  note?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`Username: ${username}\nTemporary password: ${password}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="print-area space-y-3 rounded-lg border bg-muted/40 p-4">
      <p className="text-sm font-medium">Credential slip</p>
      <dl className="space-y-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Username</dt>
          <dd className="font-mono font-semibold break-all">{username}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Temporary password</dt>
          <dd className="font-mono text-base font-semibold tracking-wide break-all select-all">{password}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        {note ?? "This password is shown only once. The user must change it at first sign-in."}
      </p>
      <div className="no-print flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden /> Print
        </Button>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { CredentialSlip } from "@/components/shared/credential-slip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { DuplicateMatch } from "./duplicates";

export interface AdmittedSummary {
  id: string;
  name: string;
  studentCode: string;
  admissionNo: string;
  rollNo: number | null;
  login: { username: string; temporaryPassword: string } | null;
}

/** Shown after a successful admission: IDs, and the one-time credential slip. */
export function AdmittedPanel({ done }: { done: AdmittedSummary }) {
  return (
    <div className="max-w-xl space-y-4 animate-in fade-in zoom-in-95 duration-500">
      <Alert className="border-success/30 bg-success/10">
        <AlertTitle>{done.name} has been admitted</AlertTitle>
        <AlertDescription>
          Student ID {done.studentCode} · Admission no. {done.admissionNo}
          {done.rollNo !== null && ` · Roll ${done.rollNo}`}
        </AlertDescription>
      </Alert>
      {done.login ? (
        <CredentialSlip username={done.login.username} password={done.login.temporaryPassword} />
      ) : (
        <p className="text-sm text-muted-foreground">No login was created.</p>
      )}
      <div className="no-print flex flex-wrap gap-2">
        <Button nativeButton={false} render={<Link href={`/admin/students/${done.id}`} />}>
          Open profile
        </Button>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Admit another
        </Button>
      </div>
    </div>
  );
}

/** Soft duplicate warning: the Admin confirms it is a different child, or goes back. */
export function DuplicatePanel({
  matches,
  pending,
  onConfirm,
  onCancel,
}: {
  matches: DuplicateMatch[];
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Alert role="alert">
      <AlertTitle>Possible duplicate</AlertTitle>
      <AlertDescription>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {matches.map((m) => (
            <li key={m.studentId}>
              {m.fullName} ({m.studentCode}), born {m.dateOfBirth}: {m.reason.toLowerCase()}
              {m.archived && " (archived)"}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={pending} onClick={onConfirm}>
            This is a different child, admit anyway
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onCancel}>
            Go back and check
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

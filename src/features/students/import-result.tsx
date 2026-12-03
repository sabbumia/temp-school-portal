"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { toCsvLine } from "@/lib/csv";

export interface ImportDone {
  imported: {
    line: number;
    fullName: string;
    studentCode: string;
    admissionNo: string;
    rollNo: number | null;
    username: string | null;
    temporaryPassword: string | null;
  }[];
  skipped: number;
}

/** Built in the browser from the response, so the passwords are never stored anywhere. */
function credentialsCsv(done: ImportDone): string {
  const head = toCsvLine(["student_id", "admission_no", "name", "roll", "username", "temporary_password"]);
  const rows = done.imported.map((s) =>
    toCsvLine([s.studentCode, s.admissionNo, s.fullName, s.rollNo?.toString() ?? "", s.username ?? "", s.temporaryPassword ?? ""]),
  );
  return `\uFEFF${[head, ...rows].join("\r\n")}\r\n`;
}

export function ImportResult({ done, onAnother }: { done: ImportDone; onAnother: () => void }) {
  const hasLogins = done.imported.some((s) => s.temporaryPassword);

  function download() {
    const url = URL.createObjectURL(new Blob([credentialsCsv(done)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "student-credentials.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-3xl space-y-4">
      <Alert>
        <AlertDescription>
          Imported {done.imported.length} student{done.imported.length === 1 ? "" : "s"}.
          {done.skipped > 0 && ` ${done.skipped} row${done.skipped === 1 ? " was" : "s were"} left out.`}
        </AlertDescription>
      </Alert>
      {hasLogins && (
        <Alert variant="destructive">
          <AlertDescription>
            Temporary passwords are shown only now. Download the file and hand the slips out; leaving this page discards
            them. Each student must change the password at first sign-in.
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        {hasLogins && (
          <Button type="button" onClick={download}>
            <Download className="size-4" aria-hidden /> Download credentials (CSV)
          </Button>
        )}
        <Button variant="outline" nativeButton={false} render={<Link href="/admin/students" />}>
          View students
        </Button>
        <Button type="button" variant="outline" onClick={onAnother}>
          Import another file
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <caption className="sr-only">Students that were imported</caption>
          <thead className="bg-muted/50 text-left">
            <tr>
              <th scope="col" className="px-3 py-2">Student</th>
              <th scope="col" className="px-3 py-2">Student ID</th>
              <th scope="col" className="px-3 py-2">Roll</th>
              <th scope="col" className="px-3 py-2">Username</th>
            </tr>
          </thead>
          <tbody>
            {done.imported.map((s) => (
              <tr key={s.studentCode} className="border-t">
                <td className="px-3 py-2">{s.fullName}</td>
                <td className="px-3 py-2 font-mono text-xs">{s.studentCode}</td>
                <td className="px-3 py-2">{s.rollNo ?? "-"}</td>
                <td className="px-3 py-2 font-mono text-xs">{s.username ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

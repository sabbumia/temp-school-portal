"use client";

import { type RefObject } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Step 1 of the import: pick a file, choose whether to create logins, check it. */
export function ImportUpload({
  fileInput,
  fileName,
  hasFile,
  pending,
  checking,
  createLogins,
  onFile,
  onCreateLogins,
  onCheck,
}: {
  fileInput: RefObject<HTMLInputElement | null>;
  fileName: string;
  hasFile: boolean;
  pending: boolean;
  checking: boolean;
  createLogins: boolean;
  onFile: (file: File | null) => void;
  onCreateLogins: (value: boolean) => void;
  onCheck: () => void;
}) {
  return (
    <section className="max-w-3xl space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">1. Choose a file</h2>
        <Button variant="outline" size="sm" nativeButton={false} render={<a href="/api/students/import-template" download />}>
          <Download className="size-4" aria-hidden /> Download template
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Up to 500 rows and 1 MB. Class and section must match the current session. Rows sharing a guardian phone are
        grouped into one family.
      </p>
      <div>
        <label htmlFor="csv-file" className="sr-only">
          CSV file
        </label>
        <input
          id="csv-file"
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-1.5"
          onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={createLogins} onChange={(e) => onCreateLogins(e.target.checked)} />
        <span>Create a student login for each row (temporary passwords are shown once, after the import)</span>
      </label>
      <Button type="button" disabled={!hasFile || pending} onClick={onCheck}>
        {checking && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Check file{fileName && ` (${fileName})`}
      </Button>
    </section>
  );
}

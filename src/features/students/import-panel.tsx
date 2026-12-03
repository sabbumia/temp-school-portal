"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CSV_MAX_BYTES } from "@/lib/csv";
import { confirmStudentImportAction, previewStudentImportAction } from "./import-actions";
import type { RowReport } from "./import-analyse";
import { ReportSummary, ReportTable, type ReportCounts } from "./import-report";
import { ImportResult, type ImportDone } from "./import-result";
import { ImportUpload } from "./import-upload";

interface Preview {
  reports: RowReport[];
  counts: ReportCounts;
  importable: number;
  token: string | null;
}

export function ImportPanel() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [includeWarnings, setIncludeWarnings] = useState(false);
  const [createLogins, setCreateLogins] = useState(true);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [done, setDone] = useState<ImportDone | null>(null);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setCsv(null);
    setFileName("");
    setPreview(null);
    setDone(null);
    setError(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function onFile(file: File | null) {
    setPreview(null);
    setError(null);
    if (!file) return;
    if (file.size > CSV_MAX_BYTES) {
      setCsv(null);
      setError("The file is larger than 1 MB.");
      return;
    }
    setFileName(file.name);
    setCsv(await file.text());
  }

  function check(warnings = includeWarnings, logins = createLogins) {
    if (!csv) return;
    setError(null);
    startTransition(async () => {
      const result = await previewStudentImportAction({ csv, includeWarnings: warnings, createLogins: logins });
      if (!result.ok) {
        setPreview(null);
        setError(result.fieldErrors?.file?.[0] ?? result.message);
        return;
      }
      setPreview(result.data);
    });
  }

  function confirm() {
    if (!csv || !preview?.token) return;
    const token = preview.token;
    startTransition(async () => {
      const result = await confirmStudentImportAction({ csv, includeWarnings, createLogins, token });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setDone(result.data);
      toast.success(`${result.data.imported.length} students imported`);
    });
  }

  if (done) return <ImportResult done={done} onAnother={reset} />;

  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <ImportUpload
        fileInput={fileInput}
        fileName={fileName}
        hasFile={csv !== null}
        pending={pending}
        checking={pending && !preview}
        createLogins={createLogins}
        onFile={(f) => void onFile(f)}
        onCreateLogins={(v) => {
          setCreateLogins(v);
          setPreview(null);
        }}
        onCheck={() => check()}
      />
      {preview && (
        <section className="space-y-4">
          <h2 className="text-sm font-medium">2. Review</h2>
          <ReportSummary counts={preview.counts} importable={preview.importable} />
          {(preview.counts.warning > 0 || includeWarnings) && (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={includeWarnings}
                onChange={(e) => {
                  setIncludeWarnings(e.target.checked);
                  check(e.target.checked);
                }}
              />
              <span>Also import rows marked &ldquo;Check&rdquo; (possible duplicates I have reviewed)</span>
            </label>
          )}
          <ReportTable reports={preview.reports} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending || !preview.token} onClick={confirm}>
              {pending && preview && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Import {preview.importable} student{preview.importable === 1 ? "" : "s"}
            </Button>
            <Button type="button" variant="outline" onClick={reset}>
              Start over
            </Button>
          </div>
          {preview.counts.error > 0 && (
            <p className="text-sm text-muted-foreground">
              Rows with errors are left out. Fix them in the file and import it again afterwards if you need them.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

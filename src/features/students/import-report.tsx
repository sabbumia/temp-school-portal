import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { RowReport } from "./import-analyse";

export type ReportCounts = { total: number; ok: number; warning: number; error: number; families: number };

export function ReportSummary({ counts, importable }: { counts: ReportCounts; importable: number }) {
  const items = [
    { label: "Rows", value: counts.total },
    { label: "Ready", value: counts.ok },
    { label: "Possible duplicates", value: counts.warning },
    { label: "Errors", value: counts.error },
    { label: "Families", value: counts.families },
  ];
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {items.map((i) => (
          <div key={i.label} className="rounded-lg border p-3">
            <dt className="text-xs text-muted-foreground">{i.label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{i.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {importable === 0 ? "Nothing can be imported yet." : `${importable} row${importable === 1 ? "" : "s"} will be imported.`}
      </p>
    </div>
  );
}

const ICON = {
  ok: <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />,
  warning: <AlertTriangle className="size-4 text-amber-600" aria-hidden />,
  error: <XCircle className="size-4 text-destructive" aria-hidden />,
};
const WORD = { ok: "Ready", warning: "Check", error: "Error" };

export function ReportTable({ reports }: { reports: RowReport[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <caption className="sr-only">Result of checking each row of the file</caption>
        <thead className="bg-muted/50 text-left">
          <tr>
            <th scope="col" className="px-3 py-2">Line</th>
            <th scope="col" className="px-3 py-2">Student</th>
            <th scope="col" className="px-3 py-2">Placement</th>
            <th scope="col" className="px-3 py-2">Result</th>
            <th scope="col" className="px-3 py-2">Details</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((r) => (
            <tr key={r.line} className="border-t align-top">
              <td className="px-3 py-2 tabular-nums">{r.line}</td>
              <td className="px-3 py-2 font-medium">{r.name || "-"}</td>
              <td className="px-3 py-2">{r.placement}</td>
              <td className="px-3 py-2">
                <span className="inline-flex items-center gap-1.5">
                  {ICON[r.status]} {WORD[r.status]}
                </span>
              </td>
              <td className="px-3 py-2">
                {r.messages.length === 0 ? (
                  <span className="text-muted-foreground">-</span>
                ) : (
                  <ul className="list-disc space-y-0.5 pl-4">
                    {r.messages.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

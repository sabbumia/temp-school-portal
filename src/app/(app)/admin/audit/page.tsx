import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { TableSkeleton } from "@/components/shared/skeletons";
import { AuditFilters, firstValue } from "@/features/audit/audit-filters";
import { AUDIT_FILTERS } from "@/features/audit/audit-constants";
import { listAudit } from "@/features/audit/queries";
import { formatDateTime } from "@/lib/dates";
import { requirePermission } from "@/lib/guards";
import { parseListParams, type RawSearchParams } from "@/lib/list-params";

export const metadata: Metadata = { title: "Audit log" };

function Json({ label, value }: { label: string; value: unknown }) {
  if (value === null || value === undefined) return null;
  return (
    <div>
      <p className="mb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{label}</p>
      <pre className="max-h-48 overflow-auto rounded-md bg-muted p-2 text-xs break-all whitespace-pre-wrap">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requirePermission("audit.view");
  const raw = await searchParams;
  const params = parseListParams(raw, AUDIT_FILTERS);
  const { rows, total } = await listAudit(params, { from: firstValue(raw.from), to: firstValue(raw.to) });

  return (
    <>
      <PageHeader
        title="Audit log"
        description="A permanent, read-only record of who did what. Entries are chained so tampering is detectable."
        breadcrumbs={[{ label: "Administration" }, { label: "Audit log" }]}
      />
      <AuditFilters raw={raw} />
      {rows.length === 0 ? (
        <EmptyState title="No matching entries" description="Try a wider date range or clear the filters." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {rows.map((r) => (
            <li key={r.id} className="px-4 py-3">
              <details>
                <summary className="flex cursor-pointer list-none flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{r.summary ?? r.action}</span>
                    <span className="block text-xs text-muted-foreground">
                      <span className="font-mono">{r.action}</span> · {r.actorUsername ?? "system"}
                      {r.actorRole ? ` (${r.actorRole})` : ""}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-xs text-muted-foreground">
                    #{r.id} · {formatDateTime(r.occurredAt)}
                  </span>
                </summary>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <p className="text-xs text-muted-foreground md:col-span-2">
                    Module <span className="font-medium text-foreground">{r.module}</span>
                    {r.recordType && (
                      <>
                        {" "}· {r.recordType} <span className="font-mono text-foreground">{r.recordId}</span>
                      </>
                    )}
                    {r.ipAddress && <> · IP {r.ipAddress}</>}
                  </p>
                  <Json label="Before" value={r.oldData} />
                  <Json label="After" value={r.newData} />
                  <Json label="Details" value={r.metadata} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/audit" searchParams={raw} page={params.page} size={params.size} total={total} />
    </>
  );
}

export default function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

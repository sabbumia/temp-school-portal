import { EmptyState } from "@/components/shared/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  /** `primary` is the card title on phones; `hide` leaves it out of the phone card. */
  mobile?: "primary" | "show" | "hide";
  className?: string;
}

/**
 * Table from tablet up; on phones each row becomes a stacked card with the key
 * fields (blueprint 10.3). Rendered on the server: cells are plain JSX.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyTitle = "Nothing to show",
  emptyDescription,
  emptyAction,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: React.ReactNode;
  emptyAction?: React.ReactNode;
}) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }
  const primary = columns.find((c) => c.mobile === "primary") ?? columns[0];
  const secondary = columns.filter((c) => c !== primary && c.mobile !== "hide");

  return (
    <>
      <div className="panel-shadow hidden overflow-x-auto rounded-2xl border bg-card animate-in fade-in duration-500 md:block">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent">
              {columns.map((c) => (
                <TableHead
                  key={c.key}
                  className={cn(
                    "h-11 px-4 text-xs font-semibold tracking-wider text-muted-foreground uppercase",
                    c.className,
                  )}
                >
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={rowKey(row)} className="group/row even:bg-muted/20">
                {columns.map((c) => (
                  <TableCell key={c.key} className={cn("px-4 py-3", c.className)}>
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className="panel-shadow rounded-2xl border bg-card p-4 animate-in fade-in slide-in-from-bottom-1 duration-500"
          >
            <div className="mb-3 border-b pb-3 font-medium">{primary.cell(row)}</div>
            <dl className="space-y-2 text-sm">
              {secondary.map((c) => (
                <div key={c.key} className={cn("flex items-start justify-between gap-3", c.className)}>
                  <dt className="shrink-0 text-muted-foreground">{c.header}</dt>
                  <dd className="min-w-0 text-right">{c.cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

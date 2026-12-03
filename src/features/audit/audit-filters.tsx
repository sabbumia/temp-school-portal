import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { RawSearchParams } from "@/lib/list-params";
import { AUDIT_FILTERS } from "./audit-constants";

const selectClass =
  "h-9 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export const firstValue = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Plain GET form: filters live in the URL and need no client JavaScript. */
export function AuditFilters({ raw }: { raw: RawSearchParams }) {
  const active = ["q", "module", "role", "from", "to"].some((k) => firstValue(raw[k]));
  return (
    <form method="get" className="no-print mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
      <Input
        name="q"
        defaultValue={firstValue(raw.q)}
        placeholder="Search user, action or summary"
        aria-label="Search"
        className="h-9 sm:max-w-xs"
      />
      <select name="module" defaultValue={firstValue(raw.module)} aria-label="Module" className={selectClass}>
        <option value="">Module: all</option>
        {AUDIT_FILTERS.module.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <select name="role" defaultValue={firstValue(raw.role)} aria-label="Role" className={selectClass}>
        <option value="">Role: all</option>
        {AUDIT_FILTERS.role.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        From
        <Input type="date" name="from" defaultValue={firstValue(raw.from)} className="h-9 w-auto" />
      </label>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        To
        <Input type="date" name="to" defaultValue={firstValue(raw.to)} className="h-9 w-auto" />
      </label>
      <Button type="submit" size="sm" className="h-9">
        Apply
      </Button>
      {active && (
        <Link href="/admin/audit" className="inline-flex h-9 items-center px-2 text-sm text-muted-foreground hover:text-foreground">
          Clear
        </Link>
      )}
    </form>
  );
}

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { totalPages } from "@/lib/list-params";

/** Server-rendered pager. Links keep every other query parameter. */
export function Pagination({
  basePath,
  searchParams,
  page,
  size,
  total,
}: {
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
  page: number;
  size: number;
  total: number;
}) {
  const pages = totalPages(total, size);
  const current = Math.min(page, pages);

  function hrefFor(target: number): string {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      const value = Array.isArray(v) ? v[0] : v;
      if (value && k !== "page") next.set(k, value);
    }
    if (target > 1) next.set("page", String(target));
    const qs = next.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const from = total === 0 ? 0 : (current - 1) * size + 1;
  const to = Math.min(total, current * size);
  const linkClass =
    "inline-flex h-9 items-center gap-1 rounded-lg border bg-card px-3 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-accent";
  const disabledClass = "pointer-events-none opacity-50";

  return (
    <div className="no-print mt-4 flex flex-col items-center justify-between gap-3 text-sm sm:flex-row">
      <p className="tabular text-muted-foreground">
        {total === 0 ? "No results" : `Showing ${from}–${to} of ${total}`}
      </p>
      <nav aria-label="Pagination" className="flex items-center gap-2">
        <Link
          href={hrefFor(current - 1)}
          aria-disabled={current <= 1}
          tabIndex={current <= 1 ? -1 : undefined}
          className={cn(linkClass, current <= 1 && disabledClass)}
        >
          <ChevronLeft className="size-4" aria-hidden /> Previous
        </Link>
        <span className="tabular rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
          Page {current} of {pages}
        </span>
        <Link
          href={hrefFor(current + 1)}
          aria-disabled={current >= pages}
          tabIndex={current >= pages ? -1 : undefined}
          className={cn(linkClass, current >= pages && disabledClass)}
        >
          Next <ChevronRight className="size-4" aria-hidden />
        </Link>
      </nav>
    </div>
  );
}

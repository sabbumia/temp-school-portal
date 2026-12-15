"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PAGE_SIZES } from "@/lib/list-params";

export interface FilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

const selectClass =
  "h-9 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm transition-colors outline-none hover:border-ring/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

/**
 * Search (debounced 300 ms) and filters. State lives in the URL so views can be
 * shared and survive a refresh; changing any filter returns to page 1.
 */
export function ListToolbar({
  placeholder = "Search",
  filters = [],
}: {
  placeholder?: string;
  filters?: FilterDef[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const [text, setText] = useState(urlQuery);
  // Back/forward navigation or "Clear" changes the URL: adopt it during render
  // (React's recommended alternative to syncing state inside an effect).
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  if (seenQuery !== urlQuery) {
    setSeenQuery(urlQuery);
    setText(urlQuery);
  }
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function push(update: Record<string, string>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(update)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function onType(value: string) {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push({ q: value.trim() }), 300);
  }

  const active = (params.get("q") ?? "") !== "" || filters.some((f) => params.get(f.key));

  return (
    <div className="no-print panel-shadow mb-4 flex flex-col gap-2 rounded-2xl border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative w-full sm:max-w-sm sm:flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={text}
          onChange={(e) => onType(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-9 pl-9"
        />
      </div>
      <SlidersHorizontal className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
      {filters.map((f) => (
        <select
          key={f.key}
          aria-label={f.label}
          value={params.get(f.key) ?? ""}
          onChange={(e) => push({ [f.key]: e.target.value })}
          className={selectClass}
        >
          <option value="">{f.label}: all</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
      <select
        aria-label="Rows per page"
        value={params.get("size") ?? ""}
        onChange={(e) => push({ size: e.target.value })}
        className={selectClass}
      >
        <option value="">Rows: default</option>
        {PAGE_SIZES.map((n) => (
          <option key={n} value={n}>
            {n} per page
          </option>
        ))}
      </select>
      {active && (
        <button
          type="button"
          onClick={() => {
            setText("");
            router.replace(pathname);
          }}
          className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm text-destructive transition-colors hover:bg-destructive/10"
        >
          <X className="size-3.5" aria-hidden /> Clear
        </button>
      )}
    </div>
  );
}

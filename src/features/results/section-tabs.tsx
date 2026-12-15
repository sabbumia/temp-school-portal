import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ResultSection } from "./types";

/** Links between sections of one exam class. The chosen section lives in the URL (?section=). */
export function SectionTabs({
  basePath,
  sections,
  sizes,
  active,
  allLabel,
}: {
  basePath: string;
  sections: ResultSection[];
  sizes: Record<string, number>;
  /** Section id, or null for the "all" tab. */
  active: string | null;
  /** When set, an extra first tab that shows every section. */
  allLabel?: string;
}) {
  const tab = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors";
  const on = "border-primary bg-primary text-primary-foreground";
  const off = "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground";
  return (
    <nav aria-label="Sections" className="no-print mb-4 flex flex-wrap gap-2">
      {allLabel && (
        <Link href={basePath} className={cn(tab, active === null ? on : off)} aria-current={active === null ? "page" : undefined}>
          {allLabel}
        </Link>
      )}
      {sections.map((s) => (
        <Link key={s.id} href={`${basePath}?section=${s.id}`} className={cn(tab, active === s.id ? on : off)} aria-current={active === s.id ? "page" : undefined}>
          Section {s.name}
          <span className="tabular text-xs opacity-80">{sizes[s.id] ?? 0}</span>
        </Link>
      ))}
    </nav>
  );
}

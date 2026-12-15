import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** A titled panel used on dashboards: heading, optional link, body. */
export function SectionCard({
  title,
  description,
  href,
  hrefLabel = "View all",
  className,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "panel-shadow flex flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground animate-in fade-in slide-in-from-bottom-1 duration-500",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b bg-gradient-to-r from-muted/60 to-transparent px-4 py-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span aria-hidden className="mt-0.5 h-4 w-1 shrink-0 rounded-full bg-primary" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">{title}</h2>
            {description && <p className="text-xs text-muted-foreground">{description}</p>}
          </div>
        </div>
        {href && (
          <Link
            href={href}
            className="group/link no-print flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
          >
            {hrefLabel}
            <ArrowRight className="size-3 transition-transform group-hover/link:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </header>
      <div className="flex-1 p-4">{children}</div>
    </section>
  );
}

/** Label/value rows for small summaries. */
export function KeyValueList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="divide-y text-sm">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between gap-4 py-2 transition-colors first:pt-0 last:pb-0 hover:bg-muted/40"
        >
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="tabular text-right font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

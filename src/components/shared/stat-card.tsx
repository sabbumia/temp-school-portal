import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "default" | "success" | "warning" | "danger" | "info";

const TONE: Record<Tone, string> = {
  default: "bg-primary/10 text-primary ring-primary/20",
  success: "bg-success/15 text-success ring-success/25",
  warning: "bg-warning/20 text-warning-foreground ring-warning/30 dark:text-warning",
  danger: "bg-destructive/10 text-destructive ring-destructive/20",
  info: "bg-info/15 text-info ring-info/25",
};

const GLOW: Record<Tone, string> = {
  default: "from-primary/10",
  success: "from-success/10",
  warning: "from-warning/15",
  danger: "from-destructive/10",
  info: "from-info/10",
};

/** A number with a label. When `href` is set the whole card links to the list behind it. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  href,
  tone = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  href?: string;
  tone?: Tone;
}) {
  const body = (
    <div
      className={cn(
        "group/stat panel-shadow relative flex h-full items-start justify-between gap-3 overflow-hidden rounded-2xl border bg-card p-4 text-card-foreground animate-in fade-in zoom-in-95 duration-500",
        href && "transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10",
      )}
    >
      <span
        aria-hidden
        className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent opacity-70", GLOW[tone])}
      />
      <div className="relative min-w-0 space-y-1">
        <p className="truncate text-sm font-medium text-muted-foreground">{label}</p>
        <p className="tabular text-2xl font-semibold tracking-tight">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="relative flex flex-col items-end gap-2">
        {icon && (
          <span
            className={cn(
              "flex size-10 items-center justify-center rounded-xl ring-1 transition-transform duration-300 group-hover/stat:scale-110 group-hover/stat:rotate-3 [&_svg]:size-5",
              TONE[tone],
            )}
          >
            {icon}
          </span>
        )}
        {href && (
          <ArrowUpRight
            className="size-3.5 text-muted-foreground transition-all duration-300 group-hover/stat:translate-x-0.5 group-hover/stat:-translate-y-0.5 group-hover/stat:text-primary"
            aria-hidden
          />
        )}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-ring">
      {body}
    </Link>
  ) : (
    body
  );
}

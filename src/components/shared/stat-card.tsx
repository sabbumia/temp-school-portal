import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "default" | "success" | "warning" | "danger" | "info";

const TONE: Record<Tone, string> = {
  default: "bg-primary/10 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-warning/20 text-warning-foreground dark:text-warning",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-info/15 text-info",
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
        "flex h-full items-start justify-between gap-3 rounded-xl border bg-card p-4 text-card-foreground",
        href && "transition-colors hover:border-primary/40 hover:bg-accent/40",
      )}
    >
      <div className="min-w-0 space-y-1">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <p className="tabular text-2xl font-semibold tracking-tight">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex flex-col items-end gap-2">
        {icon && (
          <span className={cn("flex size-9 items-center justify-center rounded-lg [&_svg]:size-4", TONE[tone])}>
            {icon}
          </span>
        )}
        {href && <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden />}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
      {body}
    </Link>
  ) : (
    body
  );
}

import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/status-badge";

/** Small presentational pieces shared by the report card and the section sheets. */

export function gradeTone(label: string | null | undefined, failLabels: Set<string>): string {
  if (!label) return "bg-muted text-muted-foreground";
  if (failLabels.has(label)) return "bg-destructive/10 text-destructive";
  return "bg-success/15 text-success";
}

export function GradeChip({ label, failLabels, className }: { label: string | null | undefined; failLabels: Set<string>; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-8 items-center justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold", gradeTone(label, failLabels), className)}>
      {label ?? "-"}
    </span>
  );
}

export function ResultBadge({ status }: { status: string }) {
  return <StatusBadge status={status} />;
}

/** Horizontal bar with an optional marker, drawn in plain HTML so it prints. */
export function Bar({ value, max = 100, tone = "primary", className }: { value: number | null; max?: number; tone?: "primary" | "success" | "danger" | "warning"; className?: string }) {
  const pct = value === null || max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  const fill = { primary: "bg-primary", success: "bg-success", danger: "bg-destructive", warning: "bg-warning" }[tone];
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)} role="presentation">
      <div className={cn("h-full rounded-full", fill)} style={{ width: `${pct}%`, printColorAdjust: "exact" }} />
    </div>
  );
}

export function toneForRate(rate: number | null): "success" | "warning" | "danger" | "primary" {
  if (rate === null) return "primary";
  if (rate >= 80) return "success";
  if (rate >= 50) return "warning";
  return "danger";
}

export function Metric({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "default" | "success" | "danger" }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("tabular text-lg font-semibold leading-tight", tone === "success" && "text-success", tone === "danger" && "text-destructive")}>{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

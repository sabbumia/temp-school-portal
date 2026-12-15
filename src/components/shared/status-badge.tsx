import { cn } from "@/lib/utils";

/**
 * One badge for every status in the system (blueprint 10.3). Attendance
 * statuses always carry a letter so colour is never the only signal.
 */

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-success/15 text-success",
  warning: "bg-warning/25 text-warning-foreground dark:text-warning",
  danger: "bg-destructive/10 text-destructive",
  info: "bg-info/15 text-info",
};

const STATUS_TONES: Record<string, Tone> = {
  // accounts and records
  active: "success",
  suspended: "danger",
  archived: "neutral",
  inactive: "neutral",
  graduated: "info",
  transferred: "warning",
  // exams and results
  draft: "neutral",
  marks_entry: "info",
  completed: "warning",
  published: "success",
  pass: "success",
  fail: "danger",
  incomplete: "warning",
  withheld: "danger",
  // payments and fees
  paid: "success",
  partial: "warning",
  unpaid: "danger",
  voided: "neutral",
  cancelled: "neutral",
  // leave
  pending: "warning",
  approved: "success",
  rejected: "danger",
  // notices
  expired: "neutral",
  // permissions
  grant: "success",
  deny: "danger",
};

const LABELS: Record<string, string> = {
  marks_entry: "Marks entry",
};

const ATTENDANCE: Record<string, { letter: string; label: string; tone: Tone }> = {
  present: { letter: "P", label: "Present", tone: "success" },
  absent: { letter: "A", label: "Absent", tone: "danger" },
  late: { letter: "L", label: "Late", tone: "warning" },
  leave: { letter: "V", label: "Leave", tone: "info" },
  half_day: { letter: "H", label: "Half day", tone: "warning" },
};

function humanize(value: string): string {
  const text = LABELS[value] ?? value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        TONE[STATUS_TONES[status] ?? "neutral"],
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {humanize(status)}
    </span>
  );
}

export function AttendanceBadge({ status, className }: { status: string; className?: string }) {
  const def = ATTENDANCE[status];
  if (!def) return <StatusBadge status={status} className={className} />;
  return (
    <span
      title={def.label}
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TONE[def.tone],
        className,
      )}
    >
      <span aria-hidden className="font-semibold">
        {def.letter}
      </span>
      <span>{def.label}</span>
    </span>
  );
}

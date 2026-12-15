import { AlertTriangle, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

/** Friendly message plus the next action (blueprint 10.4). */
export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed bg-gradient-to-b from-muted/40 to-transparent px-6 py-12 text-center animate-in fade-in zoom-in-95 duration-500",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-6">
        {icon ?? <Inbox aria-hidden />}
      </span>
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  reference,
  action,
}: {
  title?: string;
  description?: React.ReactNode;
  reference?: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-gradient-to-b from-destructive/10 to-destructive/5 px-6 py-12 text-center animate-in fade-in zoom-in-95 duration-500"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
        <AlertTriangle className="size-6" aria-hidden />
      </span>
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      {reference && <p className="text-xs text-muted-foreground">Reference: {reference}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

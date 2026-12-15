import { cn } from "@/lib/utils";

/** A titled card that groups related form fields in a two-column grid. */
export function FormSection({
  title,
  description,
  icon,
  className,
  children,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const headingId = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "panel-shadow overflow-hidden rounded-2xl border bg-card animate-in fade-in slide-in-from-bottom-1 duration-500",
        className,
      )}
    >
      <header className="flex items-center gap-3 border-b bg-gradient-to-r from-muted/60 to-transparent px-4 py-3 sm:px-5">
        {icon && (
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-4"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 id={headingId} className="text-sm font-semibold">
            {title}
          </h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </header>
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">{children}</div>
    </section>
  );
}

/** A checkbox presented as a selectable card. Spread react-hook-form's `register()` into it. */
export function CheckCard({
  title,
  description,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "title" | "type"> & {
  title: string;
  description?: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border bg-muted/30 p-3 text-sm transition-colors hover:bg-accent/50 has-[:checked]:border-primary/40 has-[:checked]:bg-primary/5 sm:col-span-2",
        className,
      )}
    >
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" {...props} />
      <span className="space-y-0.5">
        <span className="block font-medium">{title}</span>
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </span>
    </label>
  );
}

/** Sticky save bar so the submit button stays reachable on long forms. */
export function FormActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="no-print sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border bg-background/85 p-3 shadow-lg shadow-primary/5 backdrop-blur-md">
      {children}
    </div>
  );
}

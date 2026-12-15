import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

/**
 * Presentation pieces shared by the three dashboards. All server components,
 * no client JS: rings and bars are plain SVG/CSS.
 */

export type Tone = "primary" | "success" | "warning" | "danger" | "info";

const TONE = {
  primary: { tile: "from-primary/25 to-primary/5 text-primary", glow: "bg-primary/15", bar: "bg-primary", barSoft: "bg-primary/45", stroke: "stroke-primary" },
  success: { tile: "from-success/25 to-success/5 text-success", glow: "bg-success/15", bar: "bg-success", barSoft: "bg-success/45", stroke: "stroke-success" },
  warning: { tile: "from-warning/35 to-warning/5 text-warning-foreground dark:text-warning", glow: "bg-warning/20", bar: "bg-warning", barSoft: "bg-warning/45", stroke: "stroke-warning" },
  danger: { tile: "from-destructive/25 to-destructive/5 text-destructive", glow: "bg-destructive/15", bar: "bg-destructive", barSoft: "bg-destructive/45", stroke: "stroke-destructive" },
  info: { tile: "from-info/25 to-info/5 text-info", glow: "bg-info/15", bar: "bg-info", barSoft: "bg-info/45", stroke: "stroke-info" },
} satisfies Record<Tone, { tile: string; glow: string; bar: string; barSoft: string; stroke: string }>;

/** Time of day in the school's zone: greeting, date label and HH:MM for "now". */
export function schoolClock(timeZone: string, now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const dateLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return { greeting, dateLabel, hhmm: `${String(hour).padStart(2, "0")}:${minute}` };
}

/** Staggered entrance. Motion-safe only. */
function enter(i = 0): React.CSSProperties {
  return { animationDelay: `${i * 60}ms`, animationFillMode: "backwards" };
}
const ENTER = "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500";

export function Hero({
  name,
  timeZone,
  subtitle,
  aside,
  children,
}: {
  name: string;
  timeZone: string;
  subtitle?: React.ReactNode;
  aside?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { greeting, dateLabel } = schoolClock(timeZone);
  const first = name.trim().split(/\s+/)[0] || name;
  return (
    <section className={cn("hero-surface relative overflow-hidden rounded-3xl p-6 sm:p-8", ENTER)}>
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full border border-white/10" />
      <div aria-hidden className="pointer-events-none absolute -right-24 top-10 size-80 rounded-full border border-white/5" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 space-y-3">
          <p className="text-xs font-medium tracking-widest text-white/70 uppercase">{dateLabel}</p>
          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            {greeting}, {first}
          </h1>
          {subtitle && <p className="max-w-xl text-sm text-white/75 sm:text-base">{subtitle}</p>}
          {children && <div className="flex flex-wrap items-center gap-2 pt-1">{children}</div>}
        </div>
        {aside && <div className="relative shrink-0">{aside}</div>}
      </div>
    </section>
  );
}

/** A pill that sits on the hero. */
export function HeroChip({ icon, children, href }: { icon?: React.ReactNode; children: React.ReactNode; href?: string }) {
  const cls =
    "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-white backdrop-blur-sm [&_svg]:size-3.5";
  return href ? (
    <Link href={href} className={cn(cls, "transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white")}>
      {icon}
      {children}
    </Link>
  ) : (
    <span className={cls}>
      {icon}
      {children}
    </span>
  );
}

/** Progress ring. `value` is 0-100, or null for "no data". */
export function Ring({
  value,
  size = 112,
  stroke = 10,
  tone = "primary",
  onDark = false,
  label,
  caption,
}: {
  value: number | null;
  size?: number;
  stroke?: number;
  tone?: Tone;
  onDark?: boolean;
  label?: string;
  caption?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      role="img"
      aria-label={`${label ?? "Progress"}: ${value === null ? "no data" : `${Math.round(pct)} percent`}`}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={onDark ? "stroke-white/15" : "stroke-muted"} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className={cn(onDark ? "stroke-white" : TONE[tone].stroke, "transition-[stroke-dashoffset] duration-700")}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular text-2xl font-semibold leading-none">{value === null ? "-" : `${Math.round(pct)}%`}</span>
        {caption && <span className={cn("mt-1 text-[10px] tracking-wide uppercase", onDark ? "text-white/65" : "text-muted-foreground")}>{caption}</span>}
      </div>
    </div>
  );
}

/** KPI card: gradient icon tile, big figure, optional footer (bars, progress...). */
export function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
  href,
  footer,
  index = 0,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: React.ReactNode;
  tone?: Tone;
  href?: string;
  footer?: React.ReactNode;
  index?: number;
  className?: string;
}) {
  const t = TONE[tone];
  const body = (
    <div
      style={enter(index + 1)}
      className={cn(
        "group panel-shadow relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border bg-card p-5 text-card-foreground",
        ENTER,
        href && "transition duration-200 hover:-translate-y-0.5 hover:border-primary/40",
        className,
      )}
    >
      <div aria-hidden className={cn("pointer-events-none absolute -top-10 -right-10 size-32 rounded-full blur-2xl", t.glow)} />
      <div className="relative flex items-start justify-between gap-3">
        <span className={cn("flex size-11 items-center justify-center rounded-xl bg-gradient-to-br [&_svg]:size-5", t.tile)}>{icon}</span>
        {href && (
          <ArrowUpRight
            className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
            aria-hidden
          />
        )}
      </div>
      <div className="relative min-w-0 space-y-1">
        <p className="truncate text-sm text-muted-foreground">{label}</p>
        <p className="tabular text-3xl font-semibold tracking-tight">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {footer && <div className="relative mt-auto">{footer}</div>}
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

/** Titled panel. */
export function Panel({
  title,
  description,
  href,
  hrefLabel = "View all",
  icon,
  className,
  index = 0,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  hrefLabel?: string;
  icon?: React.ReactNode;
  className?: string;
  index?: number;
  children: React.ReactNode;
}) {
  return (
    <section
      style={enter(index + 4)}
      className={cn("panel-shadow flex flex-col rounded-2xl border bg-card text-card-foreground", ENTER, className)}
    >
      <header className="flex items-center justify-between gap-3 px-5 pt-5">
        <div className="flex min-w-0 items-center gap-3">
          {icon && (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-4">{icon}</span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">{title}</h2>
            {description && <p className="truncate text-xs text-muted-foreground">{description}</p>}
          </div>
        </div>
        {href && (
          <Link href={href} className="no-print flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline">
            {hrefLabel}
            <ArrowRight className="size-3" aria-hidden />
          </Link>
        )}
      </header>
      <div className="flex-1 p-5">{children}</div>
    </section>
  );
}

/** Small inline empty message for inside a panel. */
export function Quiet({ icon, title, hint }: { icon?: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 py-6 text-center">
      {icon && <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5">{icon}</span>}
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-xs text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Row of quick-action tiles. */
export function QuickActions({ items }: { items: { href: string; label: string; icon: React.ReactNode; tone?: Tone }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((a, i) => (
        <Link
          key={a.href}
          href={a.href}
          style={enter(i + 5)}
          className={cn(
            "group panel-shadow flex min-h-20 flex-col items-start justify-between gap-3 rounded-2xl border bg-card p-4 text-sm font-medium transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-ring",
            ENTER,
          )}
        >
          <span className={cn("flex size-9 items-center justify-center rounded-lg bg-gradient-to-br [&_svg]:size-4", TONE[a.tone ?? "primary"].tile)}>{a.icon}</span>
          <span className="flex w-full items-center justify-between gap-2">
            {a.label}
            <ArrowRight className="size-3.5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Vertical bars. `value` is 0-100 (a rate) or null for a missing day. */
export function Bars({
  data,
  tone = "primary",
  height = 120,
  format = (v: number) => `${Math.round(v)}%`,
  summary,
}: {
  data: { label: string; value: number | null; highlight?: boolean }[];
  tone?: Tone;
  height?: number;
  format?: (v: number) => string;
  summary: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value ?? 0));
  return (
    <div role="img" aria-label={summary}>
      <div className="flex items-end gap-2" style={{ height }}>
        {data.map((d) => {
          const h = d.value === null ? 0 : Math.max(4, (d.value / max) * 100);
          return (
            <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={d.value === null ? `${d.label}: no data` : `${d.label}: ${format(d.value)}`}>
              <span className="tabular text-[10px] text-muted-foreground">{d.value === null ? "" : format(d.value)}</span>
              <div
                className={cn(
                  "w-full max-w-10 rounded-t-md transition-all duration-700",
                  d.value === null ? "bg-muted" : d.highlight ? TONE[tone].bar : TONE[tone].barSoft,
                )}
                style={{ height: d.value === null ? 4 : `${h}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2">
        {data.map((d) => (
          <span key={d.label} className={cn("min-w-0 flex-1 truncate text-center text-[11px]", d.highlight ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Thin labelled progress bar. */
export function Meter({ label, value, total, tone = "primary" }: { label: string; value: number; total: number; tone?: Tone }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular font-medium">
          {value} <span className="text-muted-foreground">· {pct}%</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={cn("h-full rounded-full transition-all duration-700", TONE[tone].bar)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export interface TimelinePeriod {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  subtitle: string;
}

/** Today's periods as a timeline: finished, live now, still to come. */
export function PeriodTimeline({ periods, nowHhmm }: { periods: TimelinePeriod[]; nowHhmm: string }) {
  const nextIndex = periods.findIndex((p) => formatTime(p.startTime) > nowHhmm);
  return (
    <ol className="relative space-y-1">
      {periods.map((p, i) => {
        const start = formatTime(p.startTime);
        const end = formatTime(p.endTime);
        const state = end <= nowHhmm ? "done" : start <= nowHhmm ? "live" : "upcoming";
        const isNext = state === "upcoming" && i === nextIndex;
        return (
          <li key={p.id} className="relative flex gap-4 pb-3 last:pb-0">
            {i < periods.length - 1 && <span aria-hidden className="absolute top-5 bottom-0 left-[5px] w-px bg-border" />}
            <span
              aria-hidden
              className={cn(
                "relative mt-1.5 size-[11px] shrink-0 rounded-full border-2",
                state === "done" && "border-muted-foreground/40 bg-muted",
                state === "live" && "border-primary bg-primary ring-4 ring-primary/20",
                state === "upcoming" && "border-primary/50 bg-card",
              )}
            />
            <div
              className={cn(
                "min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 transition-colors",
                state === "live" ? "border-primary/40 bg-primary/5" : "border-transparent",
                state === "done" && "opacity-60",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium">{p.title}</p>
                {state === "live" && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold tracking-wide text-primary-foreground uppercase">Now</span>}
                {isNext && <span className="shrink-0 rounded-full bg-info/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-info uppercase">Next</span>}
              </div>
              <p className="tabular text-xs text-muted-foreground">
                {start} – {end}
              </p>
              <p className="truncate text-xs text-muted-foreground">{p.subtitle}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Round initials badge. */
export function Initials({ name, className }: { name: string; className?: string }) {
  const text = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span aria-hidden className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/25 to-info/15 text-xs font-semibold text-primary", className)}>
      {text || "?"}
    </span>
  );
}

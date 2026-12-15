"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavSection } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIconView } from "./nav-icons";

/**
 * Menu links with the active page highlighted. `collapsed` shows icons only.
 * The active item gets an accent bar and a filled icon tile; others lift on hover.
 */
export function NavLinks({
  sections,
  collapsed = false,
  onNavigate,
}: {
  sections: NavSection[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  // The most specific matching item wins, so /admin does not stay lit on /admin/users.
  const all = sections.flatMap((s) => s.items);
  let activeHref: string | null = null;
  for (const item of all) {
    const match = item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (match && (!activeHref || item.href.length > activeHref.length)) activeHref = item.href;
  }

  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {sections.map((section, i) => (
        <div key={section.title ?? `s${i}`} className="flex flex-col gap-0.5">
          {section.title && !collapsed && (
            <p className="flex items-center gap-2 px-3 pb-1.5 text-[10.5px] font-semibold tracking-[0.14em] text-muted-foreground/80 uppercase">
              <span>{section.title}</span>
              <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-sidebar-border to-transparent" />
            </p>
          )}
          {section.title && collapsed && i > 0 && (
            <span aria-hidden className="mx-auto mb-1 h-px w-6 bg-sidebar-border" />
          )}
          {section.items.map((item, idx) => {
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
                className={cn(
                  "group/nav relative flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm font-medium outline-none transition-all duration-200 animate-in fade-in slide-in-from-left-2 fill-mode-both md:min-h-9",
                  "focus-visible:ring-2 focus-visible:ring-sidebar-ring/60",
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-gradient-to-r from-primary/15 via-primary/8 to-transparent text-foreground shadow-[inset_0_0_0_1px] shadow-primary/15"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary shadow-[0_0_10px] shadow-primary/60"
                  />
                )}
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                      : "bg-sidebar-accent/50 text-sidebar-foreground/70 group-hover/nav:scale-110 group-hover/nav:bg-primary/15 group-hover/nav:text-primary",
                  )}
                >
                  <NavIconView name={item.icon} className="size-4" />
                </span>
                <span className={cn("truncate", collapsed && "sr-only")}>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

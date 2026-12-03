"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavSection } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIconView } from "./nav-icons";

/** Menu links with the active page highlighted. `collapsed` shows icons only. */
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
    <nav aria-label="Main" className="flex flex-col gap-4">
      {sections.map((section, i) => (
        <div key={section.title ?? `s${i}`} className="flex flex-col gap-1">
          {section.title && !collapsed && (
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {section.title}
            </p>
          )}
          {section.items.map((item) => {
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors md:min-h-9",
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <NavIconView name={item.icon} className="size-4 shrink-0" />
                <span className={cn(collapsed && "sr-only")}>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

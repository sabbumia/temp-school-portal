"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, GraduationCap, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NavSection } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavLinks } from "./nav-links";
import { ProfileMenu } from "./profile-menu";
import { ThemeToggle } from "./theme-toggle";

/**
 * Responsive frame (blueprint 10.2): collapsible sidebar on desktop, off-canvas
 * sheet on tablet and phone, top bar with session badge, theme toggle and profile menu.
 */
export function AppShell({
  schoolName,
  homeHref,
  sections,
  user,
  sessionName,
  children,
}: {
  schoolName: string;
  homeHref: string;
  sections: NavSection[];
  user: { name: string; username: string; roleLabel: string };
  sessionName: string | null;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const brand = (
    <Link href={homeHref} className="flex items-center gap-2 font-semibold">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <GraduationCap className="size-4" aria-hidden />
      </span>
      <span className={cn("truncate text-sm leading-tight", collapsed && "md:hidden")}>{schoolName}</span>
    </Link>
  );

  return (
    <div className="flex min-h-svh bg-muted/30">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>

      <aside
        data-app-chrome
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <div className={cn("flex h-14 items-center border-b border-sidebar-border px-4", collapsed && "justify-center px-0")}>
          {collapsed ? (
            <Link href={homeHref} aria-label={schoolName}>
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <GraduationCap className="size-4" aria-hidden />
              </span>
            </Link>
          ) : (
            brand
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <NavLinks sections={sections} collapsed={collapsed} />
        </div>
        <div className="border-t border-sidebar-border p-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn("w-full justify-start gap-2", collapsed && "justify-center")}
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
          >
            {collapsed ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
            {!collapsed && <span>Collapse</span>}
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          data-app-chrome
          className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-4"
        >
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" className="size-11 md:hidden" aria-label="Open menu" />
              }
            >
              <Menu className="size-5" aria-hidden />
            </SheetTrigger>
            <SheetContent
              side="left"
              showCloseButton
              className="w-72 max-w-[85vw] gap-0 bg-sidebar p-0 text-sidebar-foreground"
            >
              <SheetHeader className="h-14 justify-center border-b border-sidebar-border px-4">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <SheetDescription className="sr-only">Site navigation</SheetDescription>
                {brand}
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-3">
                <NavLinks sections={sections} onNavigate={() => setMobileOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1 md:hidden">{brand}</div>
          <div className="hidden flex-1 md:block" />

          {sessionName && (
            <span
              className="hidden items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs text-muted-foreground sm:inline-flex"
              title="Current academic session"
            >
              <CalendarDays className="size-3.5" aria-hidden />
              {sessionName}
            </span>
          )}
          <ThemeToggle />
          <ProfileMenu name={user.name} username={user.username} roleLabel={user.roleLabel} />
        </header>

        <main id="main" className="print-area mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

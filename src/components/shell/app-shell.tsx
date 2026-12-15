"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, GraduationCap, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NavSection } from "@/config/navigation";
import { initials } from "@/lib/format";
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

  const logo = (
    <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-md shadow-primary/30 ring-1 ring-white/10 transition-transform duration-300 group-hover/brand:rotate-6 group-hover/brand:scale-105">
      <GraduationCap className="size-5" aria-hidden />
    </span>
  );

  const brand = (
    <Link href={homeHref} className="group/brand flex min-w-0 items-center gap-2.5 font-semibold">
      {logo}
      <span className={cn("min-w-0 leading-tight", collapsed && "md:hidden")}>
        <span className="block truncate text-sm">{schoolName}</span>
        <span className="block truncate text-[10px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
          Management System
        </span>
      </span>
    </Link>
  );

  const userCard = (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-2",
        collapsed && "justify-center border-transparent bg-transparent p-0",
      )}
    >
      <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/60 text-xs font-semibold text-primary-foreground">
        {initials(user.name)}
        <span
          aria-hidden
          className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-sidebar bg-success"
        />
      </span>
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-xs font-semibold">{user.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{user.roleLabel}</span>
        </span>
      )}
    </div>
  );

  return (
    <div className="flex min-h-svh bg-muted/30 bg-[radial-gradient(60rem_30rem_at_100%_-10%,oklch(0.62_0.16_262/0.07),transparent_60%)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:shadow"
      >
        Skip to content
      </a>

      <aside
        data-app-chrome
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-[4px_0_24px_-16px] shadow-primary/20 transition-[width] duration-300 ease-out md:flex",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div className={cn("flex h-16 items-center border-b border-sidebar-border px-4", collapsed && "justify-center px-0")}>
          {collapsed ? (
            <Link href={homeHref} aria-label={schoolName} className="group/brand">
              {logo}
            </Link>
          ) : (
            brand
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-3 [scrollbar-width:thin]">
          <NavLinks sections={sections} collapsed={collapsed} />
        </div>
        <div className="space-y-2 border-t border-sidebar-border p-3">
          {userCard}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn("w-full justify-start gap-2 text-muted-foreground hover:text-foreground", collapsed && "justify-center")}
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
          className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 sm:px-4"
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
              <SheetHeader className="h-16 justify-center border-b border-sidebar-border px-4">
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
              className="hidden items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-xs font-medium text-foreground sm:inline-flex"
              title="Current academic session"
            >
              <span aria-hidden className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/60" />
                <span className="relative inline-flex size-2 rounded-full bg-success" />
              </span>
              <CalendarDays className="size-3.5 text-primary" aria-hidden />
              {sessionName}
            </span>
          )}
          <ThemeToggle />
          <ProfileMenu name={user.name} username={user.username} roleLabel={user.roleLabel} />
        </header>

        <main
          id="main"
          className="print-area mx-auto w-full max-w-7xl flex-1 p-4 animate-in fade-in slide-in-from-bottom-1 duration-500 sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

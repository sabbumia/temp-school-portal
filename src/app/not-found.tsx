import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/30 p-6">
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 text-center animate-in fade-in zoom-in-95 duration-500">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
          <Compass className="size-8" aria-hidden />
        </span>
        <p className="text-sm font-semibold tracking-[0.2em] text-primary">404</p>
        <h1 className="text-2xl font-semibold tracking-tight">We could not find that page</h1>
        <p className="text-sm text-muted-foreground">
          The link may be old or the page may have moved. Head back and try again.
        </p>
        <Link href="/dashboard" className={buttonVariants({ size: "lg" })}>
          Back to the dashboard
        </Link>
      </div>
    </main>
  );
}

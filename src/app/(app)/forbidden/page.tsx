import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/guards";

export const metadata: Metadata = { title: "Not allowed" };

export default async function ForbiddenPage() {
  await requireUser();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center animate-in fade-in zoom-in-95 duration-500">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
        <ShieldAlert className="size-8" aria-hidden />
      </span>
      <h1 className="text-xl font-semibold">You do not have access to that page</h1>
      <p className="text-sm text-muted-foreground">
        If you think this is a mistake, ask the school office to review your permissions.
      </p>
      <Link href="/dashboard" className={buttonVariants()}>
        Back to the dashboard
      </Link>
    </div>
  );
}

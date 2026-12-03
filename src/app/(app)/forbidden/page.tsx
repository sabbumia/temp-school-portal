import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/guards";

export const metadata: Metadata = { title: "Not allowed" };

export default async function ForbiddenPage() {
  await requireUser();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <ShieldAlert className="size-10 text-muted-foreground" aria-hidden />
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

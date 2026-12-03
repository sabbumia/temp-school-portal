import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/guards";
import { ROLE_HOME } from "@/lib/home";

export const metadata: Metadata = { title: "Dashboard" };

/** `/dashboard` is a stable address that sends each role to its own home (blueprint 7.3). */
async function Redirector(): Promise<null> {
  const user = await requireUser();
  redirect(ROLE_HOME[user.role]);
  return null;
}

export default function DashboardRedirect() {
  return (
    <Suspense fallback={null}>
      <Redirector />
    </Suspense>
  );
}

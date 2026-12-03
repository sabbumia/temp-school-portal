import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { filterNavigation } from "@/config/navigation";
import { effectivePermissions } from "@/lib/authorize";
import { getCurrentUser } from "@/lib/current-user";
import { ROLE_HOME, ROLE_LABEL } from "@/lib/home";
import { getCurrentSession, getSchoolName } from "@/lib/school";

/**
 * Frame for every signed-in page. The check lives here (close to the data) and
 * again in each page and in secureAction, never only in the proxy or the UI.
 * The menu is filtered by the user's effective permissions on the server.
 */
async function Shell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");

  const [permissions, schoolName, session] = await Promise.all([
    effectivePermissions(user),
    getSchoolName(),
    getCurrentSession(),
  ]);
  const sections = filterNavigation(user.role, (key) => permissions.has(key));

  return (
    <AppShell
      schoolName={schoolName}
      homeHref={ROLE_HOME[user.role]}
      sections={sections}
      user={{ name: user.name, username: user.username, roleLabel: ROLE_LABEL[user.role] }}
      sessionName={session?.name ?? null}
    >
      {children}
    </AppShell>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <Skeleton className="mb-4 h-8 w-48" />
          <Skeleton className="h-40 w-full" />
        </div>
      }
    >
      <Shell>{children}</Shell>
    </Suspense>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { KeyValueList, SectionCard } from "@/components/shared/section-card";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserActions } from "@/features/users/user-actions";
import { getUserDetail } from "@/features/users/queries";
import { formatDateTime } from "@/lib/dates";
import { requirePermission } from "@/lib/guards";
import { ROLE_LABEL } from "@/lib/home";
import type { RoleKey } from "@/lib/permissions";

export const metadata: Metadata = { title: "User" };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePermission("users.manage");
  const { id } = await params;
  // A malformed id is a 404, never a database error.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const user = await getUserDetail(id);
  if (!user) notFound();

  return (
    <>
      <PageHeader
        title={user.name}
        description={`${ROLE_LABEL[user.role as RoleKey] ?? user.role} · ${user.username}`}
        breadcrumbs={[{ label: "Users", href: "/admin/users" }, { label: user.name }]}
        actions={<StatusBadge status={user.status} />}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Account">
          <KeyValueList
            items={[
              { label: "Username", value: <span className="font-mono text-xs">{user.username}</span> },
              { label: "Email", value: user.email ?? "-" },
              { label: "Role", value: ROLE_LABEL[user.role as RoleKey] ?? user.role },
              { label: "Status", value: <StatusBadge status={user.status} /> },
              { label: "Password change pending", value: user.mustChangePassword ? "Yes" : "No" },
              { label: "Active sign-ins", value: user.activeSessions },
              { label: "Last sign-in", value: user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never" },
              { label: "Last sign-in IP", value: user.lastLoginIp ?? "-" },
              { label: "Locked until", value: user.lockedUntil && user.lockedUntil > new Date() ? formatDateTime(user.lockedUntil) : "-" },
            ]}
          />
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Actions" description="Every action is recorded in the audit log.">
            <UserActions userId={user.id} username={user.username} status={user.status} isSelf={user.id === admin.id} />
          </SectionCard>

          {(user.linkedStudent || user.linkedTeacher) && (
            <SectionCard title="Linked record">
              {user.linkedStudent && (
                <p className="text-sm">
                  Student: <span className="font-medium">{user.linkedStudent.fullName}</span> ({user.linkedStudent.code})
                </p>
              )}
              {user.linkedTeacher && (
                <p className="text-sm">
                  Teacher: <span className="font-medium">{user.linkedTeacher.fullName}</span> ({user.linkedTeacher.employeeId})
                </p>
              )}
            </SectionCard>
          )}

          {user.role !== "admin" && (
            <SectionCard title="Permissions">
              <p className="text-sm text-muted-foreground">
                Role defaults and per-user overrides are managed on the{" "}
                <Link className="text-primary hover:underline" href={`/admin/permissions/${user.id}`}>
                  permissions page
                </Link>
                .
              </p>
            </SectionCard>
          )}
        </div>

        <SectionCard title="Recent activity" description="Latest actions by this user" className="lg:col-span-2">
          {user.recentActivity.length === 0 ? (
            <p className="text-sm text-muted-foreground">No recorded activity.</p>
          ) : (
            <ul className="divide-y text-sm">
              {user.recentActivity.map((a) => (
                <li key={a.id} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:flex-row sm:justify-between">
                  <span>{a.summary ?? a.action}</span>
                  <span className="text-xs text-muted-foreground">{formatDateTime(a.occurredAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </>
  );
}

export default function UserDetailPage({ params }: PageProps<"/admin/users/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

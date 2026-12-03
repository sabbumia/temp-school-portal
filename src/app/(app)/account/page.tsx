import type { Metadata } from "next";
import { Suspense } from "react";
import { and, desc, eq, sql } from "drizzle-orm";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { KeyValueList, SectionCard } from "@/components/shared/section-card";
import { db } from "@/db/client";
import { sessions, users } from "@/db/schema";
import { PhoneForm, SignOutOthersButton } from "@/features/account/account-panels";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { can } from "@/lib/authorize";
import { formatDateTime } from "@/lib/dates";
import { requirePermission } from "@/lib/guards";
import { ROLE_LABEL } from "@/lib/home";
import { MIN_LENGTH } from "@/lib/password-policy";

export const metadata: Metadata = { title: "My account" };

function shortAgent(agent: string | null): string {
  if (!agent) return "Unknown device";
  const browser = /Edg\//.test(agent) ? "Edge" : /Chrome\//.test(agent) ? "Chrome" : /Firefox\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : "Browser";
  const os = /Windows/.test(agent) ? "Windows" : /Android/.test(agent) ? "Android" : /iPhone|iPad|iOS/.test(agent) ? "iOS" : /Mac OS/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

async function Content() {
  const user = await requirePermission("profile.view");
  const [[row], active, teacher, canEdit] = await Promise.all([
    db
      .select({ email: users.email, lastLoginAt: users.lastLoginAt, passwordChangedAt: users.passwordChangedAt })
      .from(users)
      .where(eq(users.id, user.id)),
    db
      .select({ id: sessions.id, ipAddress: sessions.ipAddress, userAgent: sessions.userAgent, createdAt: sessions.createdAt })
      .from(sessions)
      .where(and(eq(sessions.userId, user.id), sql`${sessions.expiresAt} > now()`))
      .orderBy(desc(sessions.createdAt)),
    user.role === "teacher" ? getTeacherByUserId(user.id) : Promise.resolve(null),
    can(user, "profile.update_limited"),
  ]);
  const minLength = user.role === "student" ? MIN_LENGTH.student : MIN_LENGTH.staff;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Profile">
        <KeyValueList
          items={[
            { label: "Name", value: user.name },
            { label: "Username", value: <span className="font-mono text-xs">{user.username}</span> },
            { label: "Role", value: ROLE_LABEL[user.role] },
            { label: "Email", value: row?.email ?? "-" },
            { label: "Last sign-in", value: row?.lastLoginAt ? formatDateTime(row.lastLoginAt) : "-" },
            { label: "Password last changed", value: row?.passwordChangedAt ? formatDateTime(row.passwordChangedAt) : "-" },
          ]}
        />
        {teacher && canEdit && (
          <div className="mt-4 border-t pt-4">
            <PhoneForm phone={teacher.phone ?? ""} />
          </div>
        )}
        {user.role === "student" && (
          <p className="mt-4 border-t pt-4 text-xs text-muted-foreground">
            To change your name, class or contact details, please ask the school office.
          </p>
        )}
      </SectionCard>

      <SectionCard title="Change password" description="Other devices are signed out when you change it.">
        <ChangePasswordForm minLength={minLength} redirectTo={null} />
      </SectionCard>

      <SectionCard title="Where you are signed in" description="Sign out any device you do not recognise." className="lg:col-span-2">
        <ul className="divide-y text-sm">
          {active.map((s) => (
            <li key={s.id} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-medium">
                {shortAgent(s.userAgent)}
                {s.id === user.sessionId && <span className="ml-2 rounded-full bg-success/15 px-2 py-0.5 text-[11px] text-success">This device</span>}
              </span>
              <span className="text-xs text-muted-foreground">
                {s.ipAddress ?? "-"} · {formatDateTime(s.createdAt)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <SignOutOthersButton otherCount={active.filter((s) => s.id !== user.sessionId).length} />
        </div>
      </SectionCard>
    </div>
  );
}

export default function AccountPage() {
  return (
    <>
      <PageHeader title="My account" description="Your details, password and sign-ins." />
      <Suspense fallback={<FormSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}


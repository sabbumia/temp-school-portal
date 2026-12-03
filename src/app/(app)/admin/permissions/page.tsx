import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { FormSkeleton } from "@/components/shared/skeletons";
import { getStoredRoleDefaults, searchPermissionTargets } from "@/features/permissions/queries";
import { RoleDefaultsGrid, type PermissionRow, type RoleGridData } from "@/features/permissions/role-defaults-grid";
import { requirePermission } from "@/lib/guards";
import { parseListParams, type RawSearchParams } from "@/lib/list-params";
import { ALWAYS_ON, PERMISSIONS, isGrantableTo } from "@/lib/permissions";

export const metadata: Metadata = { title: "Permissions" };

const rows: PermissionRow[] = PERMISSIONS.map((p) => ({ key: p.key, module: p.module, description: p.description }));

async function Targets({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { q } = parseListParams(await searchParams);
  const people = await searchPermissionTargets(q);
  if (people.length === 0) {
    return (
      <EmptyState
        title="No matching users"
        description="Only teacher and student accounts have adjustable permissions."
      />
    );
  }
  return (
    <ul className="divide-y text-sm">
      {people.map((u) => (
        <li key={u.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
          <span className="min-w-0 truncate">
            <span className="font-medium">{u.name}</span>{" "}
            <span className="font-mono text-xs text-muted-foreground">{u.username}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="text-xs text-muted-foreground capitalize">{u.role}</span>
            <Link href={`/admin/permissions/${u.id}`} className="font-medium text-primary hover:underline">
              Review
            </Link>
          </span>
        </li>
      ))}
    </ul>
  );
}

async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requirePermission("permissions.manage");
  const roles: RoleGridData[] = await Promise.all(
    (["teacher", "student"] as const).map(async (role) => ({
      role,
      selected: [...(await getStoredRoleDefaults(role))],
      notGrantable: PERMISSIONS.filter((p) => !isGrantableTo(role, p.key)).map((p) => p.key),
      locked: [...ALWAYS_ON],
    })),
  );

  return (
    <>
      <PageHeader
        title="Permissions"
        description="Role defaults apply to everyone with that role. Per-user overrides add or remove a single permission, and a deny always wins. Admin permissions cannot be changed."
        breadcrumbs={[{ label: "Administration" }, { label: "Permissions" }]}
      />
      <div className="space-y-6">
        <RoleDefaultsGrid rows={rows} roles={roles} />
        <SectionCard title="Per-user overrides" description="Find a teacher or student to review or change their permissions.">
          <Suspense fallback={null}>
            <ListToolbar placeholder="Search name or username" />
          </Suspense>
          <Suspense fallback={<FormSkeleton />}>
            <Targets searchParams={searchParams} />
          </Suspense>
        </SectionCard>
      </div>
    </>
  );
}

export default function PermissionsPage({ searchParams }: PageProps<"/admin/permissions">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

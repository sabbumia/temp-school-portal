import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { TableSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { CreateAdminDialog } from "@/features/users/create-admin-dialog";
import { listUsers, USER_FILTERS } from "@/features/users/queries";
import { formatDateTime } from "@/lib/dates";
import { requirePermission } from "@/lib/guards";
import { ROLE_LABEL } from "@/lib/home";
import { parseListParams, type RawSearchParams } from "@/lib/list-params";
import type { RoleKey } from "@/lib/permissions";

export const metadata: Metadata = { title: "Users" };

type Row = Awaited<ReturnType<typeof listUsers>>["rows"][number];

const columns: Column<Row>[] = [
  {
    key: "name",
    header: "Name",
    mobile: "primary",
    cell: (u) => (
      <Link href={`/admin/users/${u.id}`} className="font-medium text-primary hover:underline">
        {u.name}
      </Link>
    ),
  },
  { key: "username", header: "Username", cell: (u) => <span className="font-mono text-xs">{u.username}</span> },
  { key: "role", header: "Role", cell: (u) => ROLE_LABEL[u.role as RoleKey] ?? u.role },
  { key: "status", header: "Status", cell: (u) => <StatusBadge status={u.status} /> },
  {
    key: "last",
    header: "Last sign-in",
    cell: (u) => (
      <span className="text-muted-foreground">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</span>
    ),
  },
];

const statusLabel = (v: string) => v[0].toUpperCase() + v.slice(1);

/**
 * The permission check comes first and the header, button and filters are
 * rendered only after it, so a user without access is never sent any of this page.
 */
async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requirePermission("users.manage");
  const raw = await searchParams;
  const params = parseListParams(raw, USER_FILTERS);
  const { rows, total } = await listUsers(params);
  return (
    <>
      <PageHeader
        title="Users"
        description="Everyone who can sign in. Student and teacher logins are created with their records."
        breadcrumbs={[{ label: "Administration" }, { label: "Users" }]}
        actions={<CreateAdminDialog />}
      />
      <Suspense fallback={null}>
        <ListToolbar
          placeholder="Search name, username or email"
          filters={[
            { key: "role", label: "Role", options: USER_FILTERS.role.map((v) => ({ value: v, label: ROLE_LABEL[v] })) },
            { key: "status", label: "Status", options: USER_FILTERS.status.map((v) => ({ value: v, label: statusLabel(v) })) },
          ]}
        />
      </Suspense>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(u) => u.id}
        emptyTitle="No users match"
        emptyDescription="Try a different search or clear the filters."
      />
      <Pagination basePath="/admin/users" searchParams={raw} page={params.page} size={params.size} total={total} />
    </>
  );
}

export default function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

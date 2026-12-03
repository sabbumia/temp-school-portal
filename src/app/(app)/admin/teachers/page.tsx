import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UserPlus } from "lucide-react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { PersonPhoto } from "@/components/shared/person-photo";
import { TableSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { EMPLOYMENT_LABEL, EMPLOYMENT_STATUSES } from "@/features/teachers/schemas";
import { listTeachers, type TeacherListRow } from "@/features/teachers/queries";
import { can } from "@/lib/authorize";
import { requireRole } from "@/lib/guards";
import { parseListParams, type RawSearchParams } from "@/lib/list-params";

export const metadata: Metadata = { title: "Teachers" };

const columns: Column<TeacherListRow>[] = [
  {
    key: "name",
    header: "Teacher",
    mobile: "primary",
    cell: (t) => (
      <Link href={`/admin/teachers/${t.id}`} className="flex items-center gap-3 font-medium text-primary hover:underline">
        <PersonPhoto name={t.fullName} fileId={t.photoFileId} />
        <span>{t.fullName}</span>
      </Link>
    ),
  },
  { key: "id", header: "Employee ID", cell: (t) => <span className="font-mono text-xs">{t.employeeId}</span> },
  { key: "designation", header: "Designation", cell: (t) => t.designation ?? "-" },
  { key: "phone", header: "Phone", cell: (t) => t.phone ?? "-" },
  {
    key: "status",
    header: "Status",
    cell: (t) =>
      t.deletedAt ? (
        <StatusBadge status="archived" />
      ) : t.employmentStatus === "active" ? (
        <StatusBadge status="active" />
      ) : (
        <span className="text-sm">{EMPLOYMENT_LABEL[t.employmentStatus as keyof typeof EMPLOYMENT_LABEL] ?? t.employmentStatus}</span>
      ),
  },
];

async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requireRole("admin", "teachers.view");
  const raw = await searchParams;
  const params = parseListParams(raw, { status: EMPLOYMENT_STATUSES, view: ["archived"] });
  const [{ rows, total }, canCreate] = await Promise.all([listTeachers(params), can(user, "teachers.create")]);
  return (
    <>
      <PageHeader
        title="Teachers"
        description="Staff records, logins and employment status."
        breadcrumbs={[{ label: "People" }, { label: "Teachers" }]}
        actions={
          canCreate && (
            <Button nativeButton={false} render={<Link href="/admin/teachers/new" />}>
              <UserPlus className="size-4" aria-hidden /> Add teacher
            </Button>
          )
        }
      />
      <Suspense fallback={null}>
        <ListToolbar
          placeholder="Search name, employee ID, designation or phone"
          filters={[
            { key: "status", label: "Status", options: EMPLOYMENT_STATUSES.map((v) => ({ value: v, label: EMPLOYMENT_LABEL[v] })) },
            { key: "view", label: "Records", options: [{ value: "archived", label: "Archived" }] },
          ]}
        />
      </Suspense>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(t) => t.id}
        emptyTitle="No teachers match"
        emptyDescription="Try a different search or clear the filters."
      />
      <Pagination basePath="/admin/teachers" searchParams={raw} page={params.page} size={params.size} total={total} />
    </>
  );
}

export default function TeachersPage({ searchParams }: PageProps<"/admin/teachers">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

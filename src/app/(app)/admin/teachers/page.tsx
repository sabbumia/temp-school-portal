import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Phone, UserPlus } from "lucide-react";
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
      <Link href={`/admin/teachers/${t.id}`} className="group/name flex items-center gap-3">
        <PersonPhoto name={t.fullName} fileId={t.photoFileId} />
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-medium text-foreground transition-colors group-hover/name:text-primary">
            {t.fullName}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">{t.designation ?? t.employeeId}</span>
        </span>
      </Link>
    ),
  },
  { key: "id", header: "Employee ID", cell: (t) => <span className="font-mono text-xs">{t.employeeId}</span> },
  {
    key: "designation",
    header: "Designation",
    cell: (t) =>
      t.designation ? (
        <span className="inline-flex items-center rounded-lg bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
          {t.designation}
        </span>
      ) : (
        "-"
      ),
  },
  {
    key: "phone",
    header: "Phone",
    cell: (t) =>
      t.phone ? (
        <a href={`tel:${t.phone}`} className="inline-flex items-center gap-1.5 text-sm hover:text-primary">
          <Phone className="size-3.5 text-muted-foreground" aria-hidden />
          {t.phone}
        </a>
      ) : (
        "-"
      ),
  },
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
  {
    key: "open",
    header: "",
    mobile: "hide",
    className: "w-10 text-right",
    cell: (t) => (
      <Link
        href={`/admin/teachers/${t.id}`}
        aria-label={`Open ${t.fullName}`}
        className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
      >
        <ChevronRight className="size-4" aria-hidden />
      </Link>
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
        description={`Staff records, logins and employment status. ${total} ${total === 1 ? "teacher" : "teachers"} found.`}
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

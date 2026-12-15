import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Phone, Upload, UserPlus } from "lucide-react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { PageHeader } from "@/components/shared/page-header";
import { PersonPhoto } from "@/components/shared/person-photo";
import { Pagination } from "@/components/shared/pagination";
import { TableSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { listFilterOptions, listStudents, resolveScope, type StudentListRow } from "@/features/students/queries";
import { STUDENT_STATUSES } from "@/features/students/schemas";
import { can } from "@/lib/authorize";
import { requirePermission } from "@/lib/guards";
import { parseListParams, type RawSearchParams } from "@/lib/list-params";

export const metadata: Metadata = { title: "Students" };

const label = (v: string) => v[0].toUpperCase() + v.slice(1);

const columns: Column<StudentListRow>[] = [
  {
    key: "name",
    header: "Student",
    mobile: "primary",
    cell: (s) => (
      <Link href={`/admin/students/${s.id}`} className="group/name flex items-center gap-3">
        <PersonPhoto name={s.fullName} fileId={s.photoFileId} />
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-medium text-foreground transition-colors group-hover/name:text-primary">
            {s.fullName}
          </span>
          <span className="block truncate font-mono text-[11px] text-muted-foreground">{s.studentCode}</span>
        </span>
      </Link>
    ),
  },
  { key: "code", header: "Student ID", cell: (s) => <span className="font-mono text-xs">{s.studentCode}</span>, mobile: "hide" },
  { key: "adm", header: "Admission no.", cell: (s) => <span className="font-mono text-xs">{s.admissionNo}</span> },
  {
    key: "class",
    header: "Class",
    cell: (s) =>
      s.className ? (
        <span className="inline-flex items-center rounded-lg bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
          {`${s.className} ${s.sectionName ?? ""}`.trim()}
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">Not placed</span>
      ),
  },
  { key: "roll", header: "Roll", cell: (s) => <span className="tabular">{s.rollNo ?? "-"}</span> },
  {
    key: "phone",
    header: "Guardian phone",
    cell: (s) =>
      s.guardianPhone ? (
        <a href={`tel:${s.guardianPhone}`} className="inline-flex items-center gap-1.5 text-sm hover:text-primary">
          <Phone className="size-3.5 text-muted-foreground" aria-hidden />
          {s.guardianPhone}
        </a>
      ) : (
        "-"
      ),
  },
  {
    key: "status",
    header: "Status",
    cell: (s) => (s.deletedAt ? <StatusBadge status="archived" /> : <StatusBadge status={s.status} />),
  },
  {
    key: "open",
    header: "",
    mobile: "hide",
    className: "w-10 text-right",
    cell: (s) => (
      <Link
        href={`/admin/students/${s.id}`}
        aria-label={`Open ${s.fullName}`}
        className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
      >
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    ),
  },
];

async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requirePermission("students.view");
  const raw = await searchParams;
  const [options, scope] = await Promise.all([listFilterOptions(), resolveScope(user)]);
  const params = parseListParams(raw, {
    status: STUDENT_STATUSES,
    class: options.classes.map((c) => c.id),
    section: options.sections.map((s) => s.id),
    view: ["archived"],
  });
  const [{ rows, total }, canAdmit] = await Promise.all([listStudents(scope, params), can(user, "students.create")]);
  return (
    <>
      <PageHeader
        title="Students"
        description={`Admissions, class placement and family details. ${total} ${total === 1 ? "student" : "students"} found.`}
        breadcrumbs={[{ label: "People" }, { label: "Students" }]}
        actions={
          canAdmit && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" nativeButton={false} render={<Link href="/admin/students/import" />}>
                <Upload className="size-4" aria-hidden /> Import CSV
              </Button>
              <Button nativeButton={false} render={<Link href="/admin/students/new" />}>
                <UserPlus className="size-4" aria-hidden /> Admit student
              </Button>
            </div>
          )
        }
      />
      <Suspense fallback={null}>
        <ListToolbar
          placeholder="Search name, student ID, admission no. or guardian phone"
          filters={[
            { key: "class", label: "Class", options: options.classes.map((c) => ({ value: c.id, label: c.name })) },
            {
              key: "section",
              label: "Section",
              options: options.sections.map((s) => ({ value: s.id, label: `${s.className} ${s.name}` })),
            },
            { key: "status", label: "Status", options: STUDENT_STATUSES.map((v) => ({ value: v, label: label(v) })) },
            { key: "view", label: "Records", options: [{ value: "archived", label: "Archived" }] },
          ]}
        />
      </Suspense>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(s) => s.id}
        emptyTitle="No students match"
        emptyDescription="Try a different search or clear the filters."
      />
      <Pagination basePath="/admin/students" searchParams={raw} page={params.page} size={params.size} total={total} />
    </>
  );
}

export default function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

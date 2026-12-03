import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { PersonPhoto } from "@/components/shared/person-photo";
import { TableSkeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { listFilterOptions, listStudents, resolveScope, type StudentListRow } from "@/features/students/queries";
import { requireRole } from "@/lib/guards";
import { parseListParams, type RawSearchParams } from "@/lib/list-params";

export const metadata: Metadata = { title: "My students" };

const columns: Column<StudentListRow>[] = [
  {
    key: "name",
    header: "Student",
    mobile: "primary",
    cell: (s) => (
      <Link href={`/teacher/students/${s.id}`} className="flex items-center gap-3 font-medium text-primary hover:underline">
        <PersonPhoto name={s.fullName} fileId={s.photoFileId} />
        <span>{s.fullName}</span>
      </Link>
    ),
  },
  { key: "code", header: "Student ID", cell: (s) => <span className="font-mono text-xs">{s.studentCode}</span> },
  { key: "class", header: "Class", cell: (s) => `${s.className ?? ""} ${s.sectionName ?? ""}`.trim() || "-" },
  { key: "roll", header: "Roll", cell: (s) => s.rollNo ?? "-" },
  { key: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
];

async function Content({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requireRole("teacher", "students.view");
  const raw = await searchParams;
  const [scope, options] = await Promise.all([resolveScope(user), listFilterOptions()]);
  // A teacher can only filter by sections they actually teach.
  const mine = options.sections.filter((s) => scope.sectionIds.includes(s.id));
  const params = parseListParams(raw, { section: mine.map((s) => s.id) });
  const { rows, total } = await listStudents(scope, params);
  return (
    <>
      <PageHeader
        title="My students"
        description="Students in the sections you teach this session."
        breadcrumbs={[{ label: "Students" }]}
      />
      <Suspense fallback={null}>
        <ListToolbar
          placeholder="Search name or student ID"
          filters={[
            { key: "section", label: "Section", options: mine.map((s) => ({ value: s.id, label: `${s.className} ${s.name}` })) },
          ]}
        />
      </Suspense>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(s) => s.id}
        emptyTitle={scope.sectionIds.length === 0 ? "No sections assigned" : "No students match"}
        emptyDescription={
          scope.sectionIds.length === 0
            ? "You are not assigned to a section in the current session yet. Ask an Admin."
            : "Try a different search or clear the filters."
        }
      />
      <Pagination basePath="/teacher/students" searchParams={raw} page={params.page} size={params.size} total={total} />
    </>
  );
}

export default function TeacherStudentsPage({ searchParams }: PageProps<"/teacher/students">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PersonPhoto } from "@/components/shared/person-photo";
import { FormSkeleton } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { uploadStudentPhotoAction } from "@/features/students/actions";
import { ArchiveButton } from "@/features/students/archive-buttons";
import { HistoryList } from "@/features/students/history-list";
import { PhotoUpload } from "@/features/students/photo-upload";
import { ProfileView } from "@/features/students/profile-view";
import { SectionDialog } from "@/features/students/section-dialog";
import { StatusDialog } from "@/features/students/status-dialog";
import { getStudentForView, getStudentHistory, placementOptions } from "@/features/students/queries";
import { can } from "@/lib/authorize";
import { todayIn } from "@/lib/dates";
import { requireRole } from "@/lib/guards";

export const metadata: Metadata = { title: "Student" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("admin", "students.view");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const view = await getStudentForView(user, id);
  if (!view) notFound();

  const [history, placement, canEdit, canTransfer, canArchive] = await Promise.all([
    getStudentHistory(id),
    placementOptions(),
    can(user, "students.update"),
    can(user, "students.transfer"),
    can(user, "students.delete"),
  ]);
  const name = view.student.fullName ?? "Student";
  const status = view.student.status ?? "active";
  const sections = placement.sections.map((s) => ({
    id: s.id,
    label: `${s.className} ${s.name}`,
    free: s.capacity === null ? null : Math.max(0, s.capacity - s.enrolled),
  }));

  return (
    <>
      <PageHeader
        title={name}
        description={`${view.student.studentCode} · ${view.archived ? "Archived" : status}`}
        breadcrumbs={[{ label: "People" }, { label: "Students", href: "/admin/students" }, { label: name }]}
        actions={
          <>
            {canEdit && !view.archived && (
              <Button variant="outline" nativeButton={false} render={<Link href={`/admin/students/${id}/edit`} />}>
                <Pencil className="size-4" aria-hidden /> Edit
              </Button>
            )}
            {canTransfer && !view.archived && (
              <>
                <StatusDialog id={id} current={status} today={todayIn()} />
                <SectionDialog id={id} currentSectionId={view.enrollment?.sectionId ?? null} sections={sections} />
              </>
            )}
            {canArchive && <ArchiveButton id={id} name={name} archived={view.archived} />}
          </>
        }
      />

      <div className="mb-4 flex items-center gap-4 rounded-xl border bg-card p-4">
        <PersonPhoto name={name} fileId={view.student.photoFileId} large />
        {canEdit && !view.archived && (
          <PhotoUpload id={id} action={uploadStudentPhotoAction} hasPhoto={!!view.student.photoFileId} />
        )}
      </div>

      <ProfileView view={view} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <HistoryList history={history} />
      </div>
    </>
  );
}

export default function StudentDetailPage({ params }: PageProps<"/admin/students/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { FormSkeleton } from "@/components/shared/skeletons";
import { AdmitForm } from "@/features/students/admit-form";
import { placementOptions } from "@/features/students/queries";
import { requirePermission } from "@/lib/guards";
import { todayIn } from "@/lib/dates";
import { getTimezone } from "@/lib/settings";

export const metadata: Metadata = { title: "Admit student" };

async function Content() {
  await requirePermission("students.create");
  const { session, sections } = await placementOptions();
  const today = todayIn(await getTimezone());
  return (
    <>
      <PageHeader
        title="Admit student"
        description={
          session
            ? `Placement is in the current session (${session.name}). Search by guardian phone first so siblings share one family record.`
            : "There is no current session, so the student can be admitted but not placed in a section yet."
        }
        breadcrumbs={[{ label: "People" }, { label: "Students", href: "/admin/students" }, { label: "Admit" }]}
      />
      <AdmitForm
        today={today}
        sections={sections.map((s) => ({
          id: s.id,
          label: `${s.className} ${s.name}`,
          free: s.capacity === null ? null : Math.max(0, s.capacity - s.enrolled),
        }))}
      />
    </>
  );
}

export default function NewStudentPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <Content />
    </Suspense>
  );
}

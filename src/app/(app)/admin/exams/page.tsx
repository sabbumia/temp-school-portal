import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { ExamList } from "@/features/exams/exam-list";
import { GradingScaleManager } from "@/features/exams/grading-scale-manager";
import { listExams, listGradingScales } from "@/features/exams/queries";
import { listSessions, classOptions } from "@/features/academic/queries";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "Examinations" };

async function Content() {
  await requirePermission("exams.manage");
  const [exams, sessions, classes, scales] = await Promise.all([listExams(), listSessions(), classOptions(), listGradingScales()]);
  return (
    <>
      <PageHeader title="Examinations" description="Create exams, set up classes and manage the marks-to-results lifecycle." breadcrumbs={[{ label: "Exams" }]} />
      <ExamList exams={exams} sessions={sessions} classes={classes} scales={scales} />
      <div className="mt-8"><GradingScaleManager scales={scales} /></div>
    </>
  );
}

export default function ExamsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { and, desc, eq, sql } from "drizzle-orm";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { db } from "@/db/client";
import { examResults, examClasses, examinations } from "@/db/schema";
import { studentIdForUser } from "@/features/students/own";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "My results" };

async function Content() {
  const user = await requirePermission("marks.view");
  const studentId = await studentIdForUser(user.id);
  if (!studentId) return <PageHeader title="My results" description="Your student profile is not linked." breadcrumbs={[{ label: "Results" }]} />;

  const results = await db
    .select({ id: examResults.id, examName: examinations.name, className: sql<string>`c.name`, totalMarks: examResults.totalMarks, totalFullMarks: examResults.totalFullMarks, percentage: examResults.percentage, gpa: examResults.gpa, gradeLabel: examResults.gradeLabel, resultStatus: examResults.resultStatus, positionInClass: examResults.positionInClass, publishedAt: examClasses.publishedAt })
    .from(examResults)
    .innerJoin(examClasses, eq(examClasses.id, examResults.examClassId))
    .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
    .innerJoin(sql`classes c`, eq(sql`c.id`, examClasses.classId))
    .innerJoin(sql`student_enrollments e`, eq(sql`e.id`, examResults.enrollmentId))
    .where(and(eq(sql`e.student_id`, studentId), eq(examResults.isPublished, true)))
    .orderBy(desc(examClasses.publishedAt));

  return (
    <>
      <PageHeader title="My results" description="Published exam results." breadcrumbs={[{ label: "Results" }]} />
      <div className="space-y-4">
        {results.map((r) => (
          <div key={r.id} className="rounded-lg border p-4">
            <div className="flex items-center justify-between"><h3 className="font-medium">{r.examName}</h3><span className="text-sm text-muted-foreground">{r.className}</span></div>
            <div className="grid grid-cols-3 gap-2 mt-2 text-sm">
              <div><span className="text-muted-foreground">Marks:</span> {r.totalMarks}/{r.totalFullMarks}</div>
              <div><span className="text-muted-foreground">Percentage:</span> {r.percentage}%</div>
              <div><span className="text-muted-foreground">GPA:</span> {r.gpa ?? "-"}</div>
              <div><span className="text-muted-foreground">Grade:</span> {r.gradeLabel ?? "-"}</div>
              <div><span className="text-muted-foreground">Result:</span> {r.resultStatus}</div>
              <div><span className="text-muted-foreground">Position:</span> {r.positionInClass ?? "-"}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export default function StudentResultsPage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}

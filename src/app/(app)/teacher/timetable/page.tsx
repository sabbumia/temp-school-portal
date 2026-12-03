import type { Metadata } from "next";
import { Suspense } from "react";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { PageHeader } from "@/components/shared/page-header";
import { TableSkeleton } from "@/components/shared/skeletons";
import { db } from "@/db/client";
import { timetableEntries, timetablePeriods, subjects, sections, classes, teacherAssignments } from "@/db/schema";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { getCurrentSession } from "@/lib/school";
import { requirePermission } from "@/lib/guards";

export const metadata: Metadata = { title: "My timetable" };
const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

async function Content() {
  const user = await requirePermission("timetable.view");
  const session = await getCurrentSession();
  const teacher = await getTeacherByUserId(user.id);
  if (!teacher || !session) return <PageHeader title="My timetable" description="Not available." breadcrumbs={[{ label: "Timetable" }]} />;

  const entries = await db
    .select({ id: timetableEntries.id, dayOfWeek: timetableEntries.dayOfWeek, periodName: timetablePeriods.name, startTime: timetablePeriods.startTime, endTime: timetablePeriods.endTime, subjectName: subjects.name, className: classes.name, sectionName: sections.name, room: timetableEntries.room })
    .from(timetableEntries)
    .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
    .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
    .innerJoin(sections, eq(sections.id, timetableEntries.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(and(eq(timetableEntries.sessionId, session.id), eq(timetableEntries.teacherId, teacher.id)))
    .orderBy(asc(timetableEntries.dayOfWeek), asc(timetablePeriods.sortOrder));

  const byDay = new Map<number, typeof entries>();
  for (const e of entries) { const arr = byDay.get(e.dayOfWeek) ?? []; arr.push(e); byDay.set(e.dayOfWeek, arr); }

  return (
    <>
      <PageHeader title="My timetable" description="Weekly teaching schedule." breadcrumbs={[{ label: "Timetable" }]} />
      <div className="space-y-4">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
          const dayEntries = byDay.get(day) ?? [];
          if (dayEntries.length === 0) return null;
          return (
            <div key={day} className="rounded-lg border">
              <div className="bg-muted/50 px-4 py-2 font-medium">{DAYS[day]}</div>
              <div className="divide-y">{dayEntries.map((e) => (
                <div key={e.id} className="flex items-center gap-3 px-4 py-2">
                  <span className="w-24 text-xs text-muted-foreground">{e.startTime}–{e.endTime}</span>
                  <span className="font-medium">{e.subjectName}</span>
                  <span className="text-xs text-muted-foreground">{e.className} {e.sectionName}{e.room ? ` · ${e.room}` : ""}</span>
                </div>
              ))}</div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function TeacherTimetablePage() {
  return <Suspense fallback={<TableSkeleton />}><Content /></Suspense>;
}

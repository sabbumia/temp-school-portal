"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { examClasses, examinations, examSubjects, marks, studentEnrollments, teacherAssignments } from "@/db/schema";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { marksEntrySchema } from "./schemas";

function refresh() { revalidatePath("/admin/exams"); revalidatePath("/teacher/marks"); }

export const saveMarksAction = secureAction("marks.save", {
  permission: "marks.enter",
  rateLimitPerMinute: 30,
  schema: marksEntrySchema,
  handler: async (input, { tx, audit, user }) => {
    if (user.role !== "admin") {
      const teacher = await getTeacherByUserId(user.id);
      if (!teacher) throw new AppError("FORBIDDEN", "You are not a teacher.");
      const [es] = await tx
        .select({ subjectId: examSubjects.subjectId, status: examClasses.status, sessionId: examinations.sessionId })
        .from(examSubjects)
        .innerJoin(examClasses, eq(examClasses.id, examSubjects.examClassId))
        .innerJoin(examinations, eq(examinations.id, examClasses.examinationId))
        .where(eq(examSubjects.id, input.examSubjectId))
        .limit(1);
      if (!es) throw new AppError("NOT_FOUND", "Exam subject not found.");
      if (es.status !== "marks_entry") throw new AppError("INVALID_STATE", "Marks entry is not open for this exam.");
      const enrollmentIds = input.records.map((r) => r.enrollmentId);
      const rows = await tx
        .select({ id: studentEnrollments.id, sectionId: studentEnrollments.sectionId })
        .from(studentEnrollments)
        .where(inArray(studentEnrollments.id, enrollmentIds));
      const assigned = await tx
        .select({ sectionId: teacherAssignments.sectionId })
        .from(teacherAssignments)
        .where(and(eq(teacherAssignments.teacherId, teacher.id), eq(teacherAssignments.sessionId, es.sessionId), eq(teacherAssignments.subjectId, es.subjectId)));
      const allowed = new Set(assigned.map((a) => a.sectionId));
      if (rows.length !== new Set(enrollmentIds).size || rows.some((r) => !allowed.has(r.sectionId))) {
        throw new AppError("FORBIDDEN", "You can only enter marks for subjects and sections you teach.");
      }
    }
    for (const r of input.records) {
      await tx.insert(marks).values({ examSubjectId: input.examSubjectId, enrollmentId: r.enrollmentId, markStatus: r.markStatus, marksObtained: r.marksObtained ?? null, enteredBy: user.id, enteredAt: new Date() })
        .onConflictDoUpdate({ target: [marks.examSubjectId, marks.enrollmentId], set: { markStatus: r.markStatus, marksObtained: r.marksObtained ?? null, enteredBy: user.id, enteredAt: new Date() } });
    }
    await audit({ action: "marks.save", module: "exams", recordType: "marks", summary: `Saved marks for ${input.records.length} students` });
    refresh();
    return { count: input.records.length };
  },
});

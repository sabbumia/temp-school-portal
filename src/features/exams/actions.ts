"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { examClasses, examinations, examSubjects, gradingScales, grades } from "@/db/schema";
import { changeExamClassStatusSchema, createExamSchema, createGradingScaleSchema, setupExamClassSchema, updateExamSchema } from "./schemas";
import { listClassSubjects } from "@/features/academic/queries2";

function refresh() { revalidatePath("/admin/exams"); }

/* ------------------------------------------------------------------ */
/* Grading Scales                                                     */
/* ------------------------------------------------------------------ */

export const createGradingScaleAction = secureAction("exams.grading_create", {
  permission: "grading.manage",
  rateLimitPerMinute: 10,
  schema: createGradingScaleSchema,
  handler: async (input, { tx, audit }) => {
    if (input.isDefault) await tx.update(gradingScales).set({ isDefault: false }).where(eq(gradingScales.isDefault, true));
    const [scale] = await tx.insert(gradingScales).values({ name: input.name, description: input.description ?? null, isDefault: input.isDefault, isActive: true, maxGradePoint: input.maxGradePoint }).returning();
    await tx.insert(grades).values(input.grades.map((g) => ({ gradingScaleId: scale.id, ...g })));
    await audit({ action: "grading_scale.create", module: "exams", recordType: "grading_scale", recordId: scale.id, summary: `Created grading scale ${scale.name}` });
    refresh();
    return scale;
  },
});

/* ------------------------------------------------------------------ */
/* Examinations                                                       */
/* ------------------------------------------------------------------ */

export const createExamAction = secureAction("exams.create", {
  permission: "exams.manage",
  rateLimitPerMinute: 20,
  schema: createExamSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.insert(examinations).values({ ...input, resultWeight: input.resultWeight ?? "100" }).returning();
    await audit({ action: "exam.create", module: "exams", recordType: "examination", recordId: row.id, summary: `Created exam ${row.name}` });
    refresh();
    return row;
  },
});

export const updateExamAction = secureAction("exams.update", {
  permission: "exams.manage",
  rateLimitPerMinute: 20,
  schema: updateExamSchema,
  handler: async (input, { tx, audit }) => {
    const { id, ...data } = input;
    const [row] = await tx.update(examinations).set(data).where(eq(examinations.id, id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Exam not found.");
    await audit({ action: "exam.update", module: "exams", recordType: "examination", recordId: id, summary: `Updated exam ${row.name}` });
    refresh();
    return row;
  },
});

/* ------------------------------------------------------------------ */
/* Exam Classes                                                       */
/* ------------------------------------------------------------------ */

export const setupExamClassAction = secureAction("exams.setup_class", {
  permission: "exams.manage",
  rateLimitPerMinute: 20,
  schema: setupExamClassSchema,
  handler: async (input, { tx, audit }) => {
    const [ec] = await tx.insert(examClasses).values({ ...input, overallPassPercent: input.overallPassPercent ?? null, status: "draft" }).returning();
    // Copy class subjects to exam subjects
    const session = await tx.select({ sessionId: examinations.sessionId }).from(examinations).where(eq(examinations.id, input.examinationId)).limit(1);
    if (session[0]) {
      const cs = await listClassSubjects(session[0].sessionId, input.classId);
      if (cs.length > 0) {
        await tx.insert(examSubjects).values(cs.map((s) => ({
          examClassId: ec.id, subjectId: s.subjectId, fullMarks: s.fullMarks, passMarks: s.passMarks,
          isOptional: s.isOptional, countsInTotal: s.countsInTotal, sortOrder: s.sortOrder,
        })));
      }
    }
    await audit({ action: "exam_class.setup", module: "exams", recordType: "exam_class", recordId: ec.id, summary: `Set up exam class` });
    refresh();
    return ec;
  },
});

export const changeExamClassStatusAction = secureAction("exams.change_status", {
  permission: "exams.manage",
  rateLimitPerMinute: 20,
  schema: changeExamClassStatusSchema,
  handler: async (input, { tx, audit }) => {
    const data: Record<string, unknown> = { status: input.status };
    if (input.status === "marks_entry") data.marksLockedAt = null;
    if (input.status === "published") data.publishedAt = new Date();
    const [row] = await tx.update(examClasses).set(data).where(eq(examClasses.id, input.id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Exam class not found.");
    await audit({ action: "exam_class.status_change", module: "exams", recordType: "exam_class", recordId: input.id, summary: `Changed status to ${input.status}` });
    refresh();
    return row;
  },
});

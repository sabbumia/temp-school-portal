"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { classSubjects, subjects, teacherAssignments } from "@/db/schema";
import {
  createAssignmentSchema,
  createClassSubjectSchema,
  createSubjectSchema,
  deleteAssignmentSchema,
  updateClassSubjectSchema,
  updateSubjectSchema,
} from "./schemas";

function refreshAll() {
  revalidatePath("/admin/sessions");
  revalidatePath("/admin/classes");
  revalidatePath("/admin/sections");
  revalidatePath("/admin/subjects");
  revalidatePath("/admin/class-subjects");
  revalidatePath("/admin/assignments");
  revalidatePath("/admin/rollover");
}

/* ------------------------------------------------------------------ */
/* Subjects                                                           */
/* ------------------------------------------------------------------ */

export const createSubjectAction = secureAction("academic.subject_create", {
  permission: "subjects.manage",
  rateLimitPerMinute: 20,
  schema: createSubjectSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.insert(subjects).values(input).returning();
    await audit({ action: "subject.create", module: "academic", recordType: "subject", recordId: row.id, summary: `Created subject ${row.name}` });
    refreshAll();
    return row;
  },
});

export const updateSubjectAction = secureAction("academic.subject_update", {
  permission: "subjects.manage",
  rateLimitPerMinute: 20,
  schema: updateSubjectSchema,
  handler: async (input, { tx, audit }) => {
    const { id, ...data } = input;
    const [row] = await tx.update(subjects).set(data).where(eq(subjects.id, id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Subject not found.");
    await audit({ action: "subject.update", module: "academic", recordType: "subject", recordId: id, summary: `Updated subject ${row.name}` });
    refreshAll();
    return row;
  },
});

/* ------------------------------------------------------------------ */
/* Class Subjects                                                     */
/* ------------------------------------------------------------------ */

export const createClassSubjectAction = secureAction("academic.class_subject_create", {
  permission: "subjects.manage",
  rateLimitPerMinute: 30,
  schema: createClassSubjectSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.insert(classSubjects).values(input).returning();
    await audit({ action: "class_subject.create", module: "academic", recordType: "class_subject", recordId: row.id, summary: `Added subject to class` });
    refreshAll();
    return row;
  },
});

export const updateClassSubjectAction = secureAction("academic.class_subject_update", {
  permission: "subjects.manage",
  rateLimitPerMinute: 30,
  schema: updateClassSubjectSchema,
  handler: async (input, { tx, audit }) => {
    const { id, ...data } = input;
    const [row] = await tx.update(classSubjects).set(data).where(eq(classSubjects.id, id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Class subject not found.");
    await audit({ action: "class_subject.update", module: "academic", recordType: "class_subject", recordId: id, summary: `Updated class subject` });
    refreshAll();
    return row;
  },
});

export const deleteClassSubjectAction = secureAction("academic.class_subject_delete", {
  permission: "subjects.manage",
  rateLimitPerMinute: 10,
  schema: deleteAssignmentSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.select().from(classSubjects).where(eq(classSubjects.id, input.id)).limit(1);
    if (!row) throw new AppError("NOT_FOUND", "Class subject not found.");
    await tx.delete(classSubjects).where(eq(classSubjects.id, input.id));
    await audit({ action: "class_subject.delete", module: "academic", recordType: "class_subject", recordId: input.id, summary: `Removed subject from class` });
    refreshAll();
    return { id: input.id };
  },
});

/* ------------------------------------------------------------------ */
/* Teacher Assignments                                                */
/* ------------------------------------------------------------------ */

export const createAssignmentAction = secureAction("academic.assignment_create", {
  permission: "assignments.manage",
  rateLimitPerMinute: 30,
  schema: createAssignmentSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.insert(teacherAssignments).values(input).returning();
    await audit({ action: "assignment.create", module: "academic", recordType: "teacher_assignment", recordId: row.id, summary: `Assigned teacher to section` });
    refreshAll();
    return row;
  },
});

export const deleteAssignmentAction = secureAction("academic.assignment_delete", {
  permission: "assignments.manage",
  rateLimitPerMinute: 10,
  schema: deleteAssignmentSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.select().from(teacherAssignments).where(eq(teacherAssignments.id, input.id)).limit(1);
    if (!row) throw new AppError("NOT_FOUND", "Assignment not found.");
    await tx.delete(teacherAssignments).where(eq(teacherAssignments.id, input.id));
    await audit({ action: "assignment.delete", module: "academic", recordType: "teacher_assignment", recordId: input.id, summary: `Removed teacher assignment` });
    refreshAll();
    return { id: input.id };
  },
});

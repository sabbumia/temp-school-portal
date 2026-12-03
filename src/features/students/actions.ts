"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { studentEnrollments } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { formDataSchema } from "@/lib/form-data";
import { getCurrentSession } from "@/lib/school";
import { secureAction } from "@/lib/secure-action";
import { admitStudent } from "./admission";
import {
  archiveStudent,
  changeSection,
  changeStatus,
  loadStudent,
  restoreStudent,
  setStudentPhoto,
  updateContact,
  updateStudent,
} from "./manage";
import { resolveScope, searchFamiliesByPhone } from "./queries";
import {
  PHOTO_MAX_BYTES,
  admitStudentSchema,
  changeStatusSchema,
  searchFamilySchema,
  setSectionSchema,
  studentIdWithReason,
  updateContactSchema,
  updateStudentSchema,
} from "./schemas";

async function readPhoto(file: File | null) {
  if (!file) return null;
  if (file.size > PHOTO_MAX_BYTES) {
    const message = "The photo is too large (4 MB at most).";
    throw new AppError("VALIDATION", message, { file: [message] });
  }
  return { bytes: new Uint8Array(await file.arrayBuffer()), name: file.name };
}

function refresh(id?: string) {
  revalidatePath("/admin/students");
  if (id) revalidatePath(`/admin/students/${id}`);
}

export const admitStudentAction = secureAction("students.admit", {
  permission: "students.create",
  rateLimitPerMinute: 30,
  schema: formDataSchema(admitStudentSchema),
  handler: async ({ data, file }, { user, tx, audit, auditContext }) => {
    const session = await getCurrentSession();
    const photo = await readPhoto(file);
    const outcome = await admitStudent(tx, data, {
      actorId: user.id,
      auditContext,
      currentSessionId: session?.id ?? null,
      photo,
    });
    if (outcome.status === "duplicates") return outcome;
    await audit({
      action: "student.admit",
      module: "students",
      recordType: "student",
      recordId: outcome.student.id,
      summary: `Admitted ${outcome.student.fullName} (${outcome.student.studentCode})`,
      newData: {
        studentCode: outcome.student.studentCode,
        admissionNo: outcome.student.admissionNo,
        fullName: outcome.student.fullName,
        birthRegistrationNo: data.birthRegistrationNo,
        familyId: outcome.familyId,
        familyCreated: outcome.familyCreated,
        sectionId: outcome.sectionId,
        rollNo: outcome.rollNo,
        loginCreated: !!outcome.login,
      },
      metadata: { duplicateWarningConfirmed: data.confirmDuplicates },
    });
    refresh();
    return outcome;
  },
});

export const updateStudentAction = secureAction("students.update", {
  permission: "students.update",
  rateLimitPerMinute: 60,
  schema: updateStudentSchema,
  handler: async (input, { user, tx, audit }) => {
    // Teachers hold students.update only as an optional grant, and only for the
    // contact fields (see updateContactAction). The full form is Admin-only.
    if (user.role !== "admin") throw new AppError("FORBIDDEN", "Only an Admin can edit the full student record.");
    const result = await updateStudent(tx, input);
    await audit({
      action: "student.update",
      module: "students",
      recordType: "student",
      recordId: input.id,
      summary: `Updated ${result.student.fullName} (${result.student.studentCode})`,
      oldData: { student: result.studentDiff.before, family: result.familyDiff.before },
      newData: { student: result.studentDiff.after, family: result.familyDiff.after },
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const updateContactAction = secureAction("students.update_contact", {
  permission: "students.update",
  rateLimitPerMinute: 60,
  schema: updateContactSchema,
  handler: async (input, { user, tx, audit }) => {
    if (user.role === "teacher") {
      const scope = await resolveScope(user);
      const enrolled =
        scope.sessionId && scope.sectionIds.length > 0
          ? await tx
              .select({ id: studentEnrollments.id })
              .from(studentEnrollments)
              .where(
                and(
                  eq(studentEnrollments.studentId, input.id),
                  eq(studentEnrollments.sessionId, scope.sessionId),
                  inArray(studentEnrollments.sectionId, scope.sectionIds),
                ),
              )
              .limit(1)
          : [];
      // Same answer as "not found" so a teacher cannot probe other sections.
      if (enrolled.length === 0) throw new AppError("NOT_FOUND", "Student not found.");
    } else if (user.role !== "admin") {
      throw new AppError("FORBIDDEN", "You do not have permission to do that.");
    }
    const result = await updateContact(tx, input);
    await audit({
      action: "student.update_contact",
      module: "students",
      recordType: "student",
      recordId: input.id,
      summary: `Contact details updated for ${result.student.fullName}`,
      oldData: result.diff.before,
      newData: result.diff.after,
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const changeStudentStatusAction = secureAction("students.change_status", {
  permission: "students.transfer",
  rateLimitPerMinute: 30,
  schema: changeStatusSchema,
  handler: async (input, { user, tx, audit }) => {
    const session = await getCurrentSession();
    const result = await changeStatus(tx, input, user.id, session?.id ?? null);
    await audit({
      action: "student.status_change",
      module: "students",
      recordType: "student",
      recordId: input.id,
      summary: `${result.before.fullName}: ${result.before.status} to ${input.status}`,
      oldData: { status: result.before.status },
      newData: { status: input.status, effectiveDate: input.effectiveDate },
      metadata: { reason: input.reason },
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const changeSectionAction = secureAction("students.change_section", {
  permission: "students.transfer",
  rateLimitPerMinute: 30,
  schema: setSectionSchema,
  handler: async (input, { user, tx, audit }) => {
    const session = await getCurrentSession();
    const student = await loadStudent(tx, input.id);
    const result = await changeSection(tx, input, user.id, session?.id ?? null);
    await audit({
      action: "student.section_change",
      module: "students",
      recordType: "student",
      recordId: input.id,
      summary: `${student.fullName} moved section`,
      oldData: { sectionId: result.from?.sectionId ?? null, rollNo: result.from?.rollNo ?? null },
      newData: { sectionId: result.to.sectionId, rollNo: result.to.rollNo },
    });
    refresh(input.id);
    return { id: input.id, rollNo: result.to.rollNo };
  },
});

export const archiveStudentAction = secureAction("students.archive", {
  permission: "students.delete",
  rateLimitPerMinute: 20,
  schema: studentIdWithReason,
  handler: async (input, { user, tx, audit }) => {
    const before = await archiveStudent(tx, input.id, user.id);
    await audit({
      action: "student.archive",
      module: "students",
      recordType: "student",
      recordId: input.id,
      summary: `Archived ${before.fullName} (${before.studentCode})`,
      metadata: { reason: input.reason },
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const restoreStudentAction = secureAction("students.restore", {
  permission: "students.delete",
  rateLimitPerMinute: 20,
  schema: studentIdWithReason,
  handler: async (input, { tx, audit }) => {
    const before = await restoreStudent(tx, input.id);
    await audit({
      action: "student.restore",
      module: "students",
      recordType: "student",
      recordId: input.id,
      summary: `Restored ${before.fullName} (${before.studentCode})`,
      metadata: { reason: input.reason },
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const uploadStudentPhotoAction = secureAction("students.photo", {
  permission: "students.update",
  rateLimitPerMinute: 20,
  schema: formDataSchema(z.object({ id: z.uuid() })),
  handler: async ({ data, file }, { user, tx, audit, auditContext }) => {
    if (user.role !== "admin") throw new AppError("FORBIDDEN", "Only an Admin can change a student's photo.");
    const photo = await readPhoto(file);
    if (!photo) throw new AppError("VALIDATION", "Choose a photo first.", { file: ["Choose a photo first."] });
    const result = await setStudentPhoto(tx, auditContext, data.id, photo);
    await audit({
      action: "student.photo",
      module: "students",
      recordType: "student",
      recordId: data.id,
      summary: "Profile photo replaced",
      metadata: { fileId: result.fileId, replacedFileId: result.replaced },
    });
    refresh(data.id);
    return { id: data.id };
  },
});

/** Admin: find an existing family by guardian phone while admitting a sibling. */
export const searchFamilyAction = secureAction("students.search_family", {
  permission: "students.create",
  rateLimitPerMinute: 60,
  schema: searchFamilySchema,
  handler: async (input) => {
    const found = await searchFamiliesByPhone(input.phone);
    return found.map((f) => ({
      id: f.family.id,
      guardianPhone: f.family.guardianPhone,
      fatherName: f.family.fatherName,
      motherName: f.family.motherName,
      guardianName: f.family.guardianName,
      children: f.children,
    }));
  },
});


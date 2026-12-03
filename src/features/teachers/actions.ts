"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/lib/action-result";
import { formDataSchema } from "@/lib/form-data";
import { secureAction } from "@/lib/secure-action";
import { PHOTO_MAX_BYTES } from "@/features/students/schemas";
import { addSalary } from "./salary";
import {
  archiveTeacher,
  changeEmploymentStatus,
  createTeacher,
  restoreTeacher,
  setTeacherPhoto,
  updateTeacher,
} from "./service";
import {
  createTeacherSchema,
  salarySchema,
  teacherIdWithReason,
  teacherStatusSchema,
  updateTeacherSchema,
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
  revalidatePath("/admin/teachers");
  if (id) revalidatePath(`/admin/teachers/${id}`);
}

export const createTeacherAction = secureAction("teachers.create", {
  permission: "teachers.create",
  rateLimitPerMinute: 30,
  schema: formDataSchema(createTeacherSchema),
  handler: async ({ data, file }, { user, tx, audit, auditContext }) => {
    const photo = await readPhoto(file);
    const created = await createTeacher(tx, data, { actorId: user.id, photo, auditContext });
    await audit({
      action: "teacher.create",
      module: "teachers",
      recordType: "teacher",
      recordId: created.id,
      summary: `Added ${created.fullName} (${created.employeeId})`,
      newData: { employeeId: created.employeeId, fullName: created.fullName, nationalIdNo: data.nationalIdNo, loginCreated: !!created.login },
    });
    refresh();
    return created;
  },
});

export const updateTeacherAction = secureAction("teachers.update", {
  permission: "teachers.update",
  rateLimitPerMinute: 60,
  schema: updateTeacherSchema,
  handler: async (input, { tx, audit }) => {
    const result = await updateTeacher(tx, input);
    await audit({
      action: "teacher.update",
      module: "teachers",
      recordType: "teacher",
      recordId: input.id,
      summary: `Updated ${result.teacher.fullName} (${result.teacher.employeeId})`,
      oldData: result.diff.before,
      newData: result.diff.after,
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const changeTeacherStatusAction = secureAction("teachers.change_status", {
  permission: "teachers.update",
  rateLimitPerMinute: 30,
  schema: teacherStatusSchema,
  handler: async (input, { user, tx, audit }) => {
    const before = await changeEmploymentStatus(tx, input, user.id);
    await audit({
      action: "teacher.status_change",
      module: "teachers",
      recordType: "teacher",
      recordId: input.id,
      summary: `${before.fullName}: ${before.employmentStatus} to ${input.status}`,
      oldData: { employmentStatus: before.employmentStatus },
      newData: { employmentStatus: input.status, leavingDate: input.leavingDate || null },
      metadata: { reason: input.reason },
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const archiveTeacherAction = secureAction("teachers.archive", {
  permission: "teachers.delete",
  rateLimitPerMinute: 20,
  schema: teacherIdWithReason,
  handler: async (input, { user, tx, audit }) => {
    const before = await archiveTeacher(tx, input.id, user.id);
    await audit({
      action: "teacher.archive",
      module: "teachers",
      recordType: "teacher",
      recordId: input.id,
      summary: `Archived ${before.fullName} (${before.employeeId})`,
      metadata: { reason: input.reason },
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const restoreTeacherAction = secureAction("teachers.restore", {
  permission: "teachers.delete",
  rateLimitPerMinute: 20,
  schema: teacherIdWithReason,
  handler: async (input, { tx, audit }) => {
    const before = await restoreTeacher(tx, input.id);
    await audit({
      action: "teacher.restore",
      module: "teachers",
      recordType: "teacher",
      recordId: input.id,
      summary: `Restored ${before.fullName} (${before.employeeId})`,
      metadata: { reason: input.reason },
    });
    refresh(input.id);
    return { id: input.id };
  },
});

export const uploadTeacherPhotoAction = secureAction("teachers.photo", {
  permission: "teachers.update",
  rateLimitPerMinute: 20,
  schema: formDataSchema(z.object({ id: z.uuid() })),
  handler: async ({ data, file }, { tx, audit, auditContext }) => {
    const photo = await readPhoto(file);
    if (!photo) throw new AppError("VALIDATION", "Choose a photo first.", { file: ["Choose a photo first."] });
    const result = await setTeacherPhoto(tx, auditContext, data.id, photo);
    await audit({
      action: "teacher.photo",
      module: "teachers",
      recordType: "teacher",
      recordId: data.id,
      summary: "Profile photo replaced",
      metadata: { fileId: result.fileId, replacedFileId: result.replaced },
    });
    refresh(data.id);
    return { id: data.id };
  },
});

export const addSalaryAction = secureAction("teachers.salary_add", {
  permission: "teachers.salary.view",
  rateLimitPerMinute: 20,
  schema: salarySchema,
  handler: async (input, { user, tx, audit }) => {
    const row = await addSalary(tx, input, user.id);
    await audit({
      action: "teacher.salary_add",
      module: "teachers",
      recordType: "teacher_salary",
      recordId: row.id,
      summary: `Salary record from ${row.effectiveFrom}`,
      newData: { teacherId: row.teacherId, effectiveFrom: row.effectiveFrom, basic: row.basicAmount, allowances: row.allowances, deductions: row.deductions },
    });
    refresh(input.teacherId);
    return { id: row.id };
  },
});

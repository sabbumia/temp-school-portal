import "server-only";
import { and, eq, ne } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { teachers, users } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { diffFields, type AuditContext } from "@/lib/audit";
import { formatEmployeeId, usernameFromCode } from "@/lib/codes";
import { uniqueViolation } from "@/lib/db-errors";
import { reserveSequence } from "@/lib/numbering";
import { getSettingTx } from "@/lib/settings";
import { blankToNull } from "@/lib/validators";
import { markFileDeleted, storeUpload } from "@/features/files/service";
import { createAccount, reactivateUser, suspendUser, type PreparedCredential } from "@/features/users/service";
import { LEAVING_STATUSES, type CreateTeacherInput, type EmploymentStatus, type UpdateTeacherInput } from "./schemas";

export function teacherColumns(v: Omit<CreateTeacherInput, "createLogin">) {
  return {
    fullName: v.fullName.trim().replace(/\s+/g, " "),
    fullNameBn: blankToNull(v.fullNameBn),
    gender: v.gender,
    dateOfBirth: blankToNull(v.dateOfBirth),
    phone: blankToNull(v.phone),
    email: blankToNull(v.email)?.toLowerCase() ?? null,
    address: blankToNull(v.address),
    nationalIdNo: blankToNull(v.nationalIdNo),
    qualification: blankToNull(v.qualification),
    designation: blankToNull(v.designation),
    joiningDate: blankToNull(v.joiningDate),
    emergencyContactName: blankToNull(v.emergencyContactName),
    emergencyContactPhone: blankToNull(v.emergencyContactPhone),
    isPublic: v.isPublic,
  };
}

export function mapTeacherConflict(error: unknown): never {
  const name = uniqueViolation(error)?.constraint;
  if (name === "teachers_national_id_unique") {
    throw new AppError("CONFLICT", "Another active teacher has this national ID.", {
      nationalIdNo: ["Another active teacher has this national ID."],
    });
  }
  throw error;
}

export async function loadTeacher(tx: Tx, id: string, opts: { includeArchived?: boolean } = {}) {
  const [row] = await tx.select().from(teachers).where(eq(teachers.id, id)).for("update").limit(1);
  if (!row || (row.deletedAt && !opts.includeArchived)) throw new AppError("NOT_FOUND", "Teacher not found.");
  return row;
}

async function assertEmailFree(tx: Tx, email: string | null, linkedUserId: string | null) {
  if (!email) return;
  const clash = await tx
    .select({ id: users.id })
    .from(users)
    .where(linkedUserId ? and(eq(users.email, email), ne(users.id, linkedUserId)) : eq(users.email, email))
    .limit(1);
  if (clash.length > 0) {
    throw new AppError("CONFLICT", "That email is already used by another account.", {
      email: ["That email is already used by another account."],
    });
  }
}

/** New teacher: employee ID from the gap-free counter, optional login named after the ID. */
export async function createTeacher(
  tx: Tx,
  input: CreateTeacherInput,
  ctx: { actorId: string; photo: { bytes: Uint8Array; name: string } | null; auditContext: AuditContext; credential?: PreparedCredential },
) {
  const cols = teacherColumns(input);
  await assertEmailFree(tx, cols.email, null);
  try {
    const prefix = await getSettingTx(tx, "teacher.id_prefix");
    const [seq] = await reserveSequence(tx, "employee_id", 1);
    const employeeId = formatEmployeeId(prefix, seq);

    let userId: string | null = null;
    let login: { username: string; temporaryPassword: string } | null = null;
    if (input.createLogin) {
      const account = await createAccount(tx, {
        name: cols.fullName,
        username: usernameFromCode(employeeId),
        role: "teacher",
        email: cols.email,
        createdBy: ctx.actorId,
        credential: ctx.credential,
      });
      userId = account.id;
      login = { username: account.username, temporaryPassword: account.temporaryPassword };
    }
    const [row] = await tx
      .insert(teachers)
      .values({ ...cols, employeeId, userId, createdBy: ctx.actorId })
      .returning({ id: teachers.id });

    if (ctx.photo) {
      const file = await storeUpload(tx, ctx.auditContext, {
        bytes: ctx.photo.bytes,
        originalName: ctx.photo.name,
        purpose: "teacher_photo",
        entityType: "teacher",
        entityId: row.id,
      });
      await tx.update(teachers).set({ photoFileId: file.id }).where(eq(teachers.id, row.id));
    }
    return { id: row.id, employeeId, fullName: cols.fullName, login };
  } catch (error) {
    if (error instanceof AppError) throw error;
    return mapTeacherConflict(error);
  }
}

export async function updateTeacher(tx: Tx, input: UpdateTeacherInput) {
  const before = await loadTeacher(tx, input.id);
  const { id, ...rest } = input;
  const cols = teacherColumns({ ...rest });
  await assertEmailFree(tx, cols.email, before.userId);
  try {
    const [after] = await tx
      .update(teachers)
      .set({ ...cols, updatedAt: new Date() })
      .where(eq(teachers.id, id))
      .returning();
    if (before.userId) {
      await tx
        .update(users)
        .set({ name: after.fullName, ...(cols.email !== before.email ? { email: cols.email } : {}) })
        .where(eq(users.id, before.userId));
    }
    return { teacher: after, diff: diffFields(before, after) };
  } catch (error) {
    return mapTeacherConflict(error);
  }
}

/**
 * Employment status change. A leaving status (resigned, terminated, retired) ends
 * the login; on leave keeps it. Returning to active re-enables it and clears the
 * leaving date.
 */
export async function changeEmploymentStatus(
  tx: Tx,
  input: { id: string; status: EmploymentStatus; leavingDate: string },
  actorId: string,
) {
  const before = await loadTeacher(tx, input.id);
  if (before.employmentStatus === input.status) {
    throw new AppError("INVALID_STATE", `The teacher is already ${input.status.replace("_", " ")}.`);
  }
  const leaving = LEAVING_STATUSES.includes(input.status);
  await tx
    .update(teachers)
    .set({
      employmentStatus: input.status,
      leavingDate: leaving ? input.leavingDate : null,
      updatedAt: new Date(),
    })
    .where(eq(teachers.id, input.id));

  if (before.userId) {
    const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, before.userId));
    if (leaving && account?.status === "active") await suspendUser(tx, before.userId, actorId);
    if (!leaving && account?.status === "suspended") await reactivateUser(tx, before.userId);
  }
  return before;
}

export async function archiveTeacher(tx: Tx, id: string, actorId: string) {
  const before = await loadTeacher(tx, id);
  await tx
    .update(teachers)
    .set({ deletedAt: new Date(), deletedBy: actorId, updatedAt: new Date() })
    .where(eq(teachers.id, id));
  if (before.userId) {
    const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, before.userId));
    if (account?.status === "active") await suspendUser(tx, before.userId, actorId);
  }
  return before;
}

export async function restoreTeacher(tx: Tx, id: string) {
  const before = await loadTeacher(tx, id, { includeArchived: true });
  if (!before.deletedAt) throw new AppError("INVALID_STATE", "That teacher is not archived.");
  try {
    await tx
      .update(teachers)
      .set({ deletedAt: null, deletedBy: null, updatedAt: new Date() })
      .where(eq(teachers.id, id));
  } catch (error) {
    return mapTeacherConflict(error);
  }
  if (before.userId && !LEAVING_STATUSES.includes(before.employmentStatus as EmploymentStatus)) {
    const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, before.userId));
    if (account?.status === "suspended") await reactivateUser(tx, before.userId);
  }
  return before;
}

export async function setTeacherPhoto(
  tx: Tx,
  ctx: AuditContext,
  id: string,
  file: { bytes: Uint8Array; name: string },
) {
  const teacher = await loadTeacher(tx, id);
  const stored = await storeUpload(tx, ctx, {
    bytes: file.bytes,
    originalName: file.name,
    purpose: "teacher_photo",
    entityType: "teacher",
    entityId: id,
  });
  await tx.update(teachers).set({ photoFileId: stored.id, updatedAt: new Date() }).where(eq(teachers.id, id));
  if (teacher.photoFileId) await markFileDeleted(tx, ctx, teacher.photoFileId);
  return { fileId: stored.id, replaced: teacher.photoFileId };
}


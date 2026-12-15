import "server-only";
import { and, eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { families, studentEnrollments, studentHistory, students, users } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { diffFields, type AuditContext } from "@/lib/audit";
import { markFileDeleted, storeUpload } from "@/features/files/service";
import { reactivateUser, suspendUser } from "@/features/users/service";
import { blankToNull } from "@/lib/validators";
import { todayIn } from "@/lib/dates";
import { getTimezone } from "@/lib/settings";
import { familyColumns, mapStudentConflict, placeInSection, studentColumns } from "./admission";
import type { StudentStatus, UpdateContactInput, UpdateStudentInput } from "./schemas";

/** Loads a student row or throws NOT_FOUND. Locks the row so concurrent edits queue. */
export async function loadStudent(tx: Tx, id: string, opts: { includeArchived?: boolean } = {}) {
  const [row] = await tx.select().from(students).where(eq(students.id, id)).for("update").limit(1);
  if (!row || (row.deletedAt && !opts.includeArchived)) throw new AppError("NOT_FOUND", "Student not found.");
  return row;
}

export async function updateStudent(tx: Tx, input: UpdateStudentInput) {
  const before = await loadStudent(tx, input.id);
  const fields = studentColumns(input);
  try {
    const [after] = await tx
      .update(students)
      .set({
        ...fields,
        guardianAccessAcknowledgedAt: input.guardianAccessAcknowledged
          ? (before.guardianAccessAcknowledgedAt ?? new Date())
          : null,
        updatedAt: new Date(),
      })
      .where(eq(students.id, input.id))
      .returning();
    const [familyBefore] = await tx.select().from(families).where(eq(families.id, before.familyId));
    const [familyAfter] = await tx
      .update(families)
      .set({ ...familyColumns(input.guardian), updatedAt: new Date() })
      .where(eq(families.id, before.familyId))
      .returning();
    // A renamed student keeps the linked login's display name in step.
    if (before.userId && before.fullName !== after.fullName) {
      await tx.update(users).set({ name: after.fullName }).where(eq(users.id, before.userId));
    }
    return {
      student: after,
      studentDiff: diffFields(before, after),
      familyDiff: diffFields(familyBefore, familyAfter),
    };
  } catch (error) {
    return mapStudentConflict(error);
  }
}

/** The small set of contact fields a teacher with `students.update` may change. */
export async function updateContact(tx: Tx, input: UpdateContactInput) {
  const before = await loadStudent(tx, input.id);
  const [after] = await tx
    .update(students)
    .set({
      phone: blankToNull(input.phone),
      presentAddress: blankToNull(input.presentAddress),
      permanentAddress: blankToNull(input.permanentAddress),
      bloodGroup: blankToNull(input.bloodGroup),
      updatedAt: new Date(),
    })
    .where(eq(students.id, input.id))
    .returning();
  return { student: after, diff: diffFields(before, after) };
}

const HISTORY_FOR_STATUS: Record<Exclude<StudentStatus, "active">, "status_change" | "graduation" | "transfer_out"> = {
  inactive: "status_change",
  graduated: "graduation",
  transferred: "transfer_out",
};

/**
 * Changes a student's status with a reason. Leaving statuses suspend the login
 * (sessions end); returning to active re-enables it. The enrollment of the
 * current session is closed accordingly so reports stop counting the student.
 */
export async function changeStatus(
  tx: Tx,
  input: { id: string; status: StudentStatus; effectiveDate: string; reason: string },
  actorId: string,
  sessionId: string | null,
) {
  const before = await loadStudent(tx, input.id);
  if (before.status === input.status) {
    throw new AppError("INVALID_STATE", `The student is already ${input.status}.`);
  }
  await tx
    .update(students)
    .set({ status: input.status, statusChangedOn: input.effectiveDate, updatedAt: new Date() })
    .where(eq(students.id, input.id));

  if (sessionId) {
    const closing = input.status === "graduated" ? "graduated" : input.status === "transferred" ? "transferred_out" : "withdrawn";
    const forStudent = and(eq(studentEnrollments.studentId, input.id), eq(studentEnrollments.sessionId, sessionId));
    if (input.status === "active") {
      await tx
        .update(studentEnrollments)
        .set({ status: "active", leftOn: null, outcomeNote: null, updatedAt: new Date() })
        .where(and(forStudent, eq(studentEnrollments.status, "withdrawn")));
    } else {
      await tx
        .update(studentEnrollments)
        .set({ status: closing, leftOn: input.effectiveDate, outcomeNote: input.reason, updatedAt: new Date() })
        .where(and(forStudent, eq(studentEnrollments.status, "active")));
    }
  }

  await tx.insert(studentHistory).values({
    studentId: input.id,
    eventType: input.status === "active" ? "readmission" : HISTORY_FOR_STATUS[input.status],
    eventDate: input.effectiveDate,
    sessionId,
    details: { from: before.status, to: input.status, reason: input.reason },
    recordedBy: actorId,
  });

  if (before.userId) {
    const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, before.userId));
    if (input.status !== "active" && account?.status === "active") await suspendUser(tx, before.userId, actorId);
    if (input.status === "active" && account?.status === "suspended") await reactivateUser(tx, before.userId);
  }
  return { before, status: input.status };
}

/** Moves the student to another section of the current session.
 *  The OLD enrollment is closed (status = 'transferred_out') rather than deleted,
 *  so attendance and marks history stay intact. A new enrollment is created. */
export async function changeSection(
  tx: Tx,
  input: { id: string; sectionId: string },
  actorId: string,
  sessionId: string | null,
) {
  const student = await loadStudent(tx, input.id);
  if (!sessionId) throw new AppError("INVALID_STATE", "There is no current academic session.");
  if (student.status !== "active") throw new AppError("INVALID_STATE", "Only active students can change section.");

  const [current] = await tx
    .select()
    .from(studentEnrollments)
    .where(and(eq(studentEnrollments.studentId, input.id), eq(studentEnrollments.sessionId, sessionId)))
    .limit(1);
  if (current?.sectionId === input.sectionId) {
    throw new AppError("INVALID_STATE", "The student is already in that section.");
  }

  const today = todayIn(await getTimezone());

  // Close the old enrollment instead of deleting it, so attendance and marks
  // that reference enrollmentId stay intact.
  if (current) {
    await tx
      .update(studentEnrollments)
      .set({ status: "transferred_out", leftOn: today })
      .where(eq(studentEnrollments.id, current.id));
  }

  const placed = await placeInSection(tx, input.id, input.sectionId, today);
  await tx.insert(studentHistory).values({
    studentId: input.id,
    eventType: "section_change",
    eventDate: today,
    sessionId,
    fromSectionId: current?.sectionId ?? null,
    toSectionId: placed.sectionId,
    details: { fromRoll: current?.rollNo ?? null, toRoll: placed.rollNo },
    recordedBy: actorId,
  });
  return { from: current ?? null, to: placed };
}

/** Archive (soft delete). The row stays, so marks, fees and attendance history stay intact. */
export async function archiveStudent(tx: Tx, id: string, actorId: string) {
  const before = await loadStudent(tx, id);
  await tx
    .update(students)
    .set({ deletedAt: new Date(), deletedBy: actorId, updatedAt: new Date() })
    .where(eq(students.id, id));
  if (before.userId) {
    const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, before.userId));
    if (account?.status === "active") await suspendUser(tx, before.userId, actorId);
  }
  return before;
}

export async function restoreStudent(tx: Tx, id: string) {
  const before = await loadStudent(tx, id, { includeArchived: true });
  if (!before.deletedAt) throw new AppError("INVALID_STATE", "That student is not archived.");
  try {
    await tx
      .update(students)
      .set({ deletedAt: null, deletedBy: null, updatedAt: new Date() })
      .where(eq(students.id, id));
  } catch (error) {
    return mapStudentConflict(error);
  }
  if (before.userId && before.status === "active") {
    const [account] = await tx.select({ status: users.status }).from(users).where(eq(users.id, before.userId));
    if (account?.status === "suspended") await reactivateUser(tx, before.userId);
  }
  return before;
}

/** Replaces the profile photo; the old file goes through the 30-day soft delete. */
export async function setStudentPhoto(
  tx: Tx,
  ctx: AuditContext,
  id: string,
  file: { bytes: Uint8Array; name: string },
) {
  const student = await loadStudent(tx, id);
  const stored = await storeUpload(tx, ctx, {
    bytes: file.bytes,
    originalName: file.name,
    purpose: "student_photo",
    entityType: "student",
    entityId: id,
  });
  await tx.update(students).set({ photoFileId: stored.id, updatedAt: new Date() }).where(eq(students.id, id));
  if (student.photoFileId) await markFileDeleted(tx, ctx, student.photoFileId);
  return { fileId: stored.id, replaced: student.photoFileId };
}


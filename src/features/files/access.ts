import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db, type DbOrTx } from "@/db/client";
import {
  academicSessions,
  documents,
  sections,
  studentEnrollments,
  students,
  teacherAssignments,
  teachers,
  uploadedFiles,
} from "@/db/schema";
import { can } from "@/lib/authorize";
import type { CurrentUser } from "@/lib/current-user";

type FileRow = typeof uploadedFiles.$inferSelect;

/** The teacher record linked to a login, if any. */
export async function teacherIdFor(tx: DbOrTx, userId: string): Promise<string | null> {
  const [t] = await tx
    .select({ id: teachers.id })
    .from(teachers)
    .where(and(eq(teachers.userId, userId), isNull(teachers.deletedAt)))
    .limit(1);
  return t?.id ?? null;
}

/** Is this teacher the class teacher or a subject teacher of the student, this session? */
export async function teacherCoversStudent(tx: DbOrTx, teacherId: string, studentId: string): Promise<boolean> {
  const rows = await tx
    .select({ sectionId: studentEnrollments.sectionId, classTeacherId: sections.classTeacherId })
    .from(studentEnrollments)
    .innerJoin(academicSessions, eq(academicSessions.id, studentEnrollments.sessionId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .where(and(eq(studentEnrollments.studentId, studentId), eq(academicSessions.isCurrent, true)))
    .limit(1);
  const row = rows[0];
  if (!row) return false;
  if (row.classTeacherId === teacherId) return true;
  const [assigned] = await tx
    .select({ id: teacherAssignments.id })
    .from(teacherAssignments)
    .where(and(eq(teacherAssignments.teacherId, teacherId), eq(teacherAssignments.sectionId, row.sectionId)))
    .limit(1);
  return !!assigned;
}

/**
 * Decides whether `user` may read `file`. DEFAULT DENY: a purpose with no rule
 * below is readable by Admin (files.manage) only. Never trust a file id from the
 * browser: this re-loads ownership from the database every time.
 */
export async function canReadFile(user: CurrentUser | null, file: FileRow, tx: DbOrTx = db): Promise<boolean> {
  if (file.status !== "active" && file.status !== "replaced") return false;
  if (file.visibility === "public") return true;
  if (!user) return false;
  if (user.role === "admin" && (await can(user, "files.manage"))) return true;

  switch (file.purpose) {
    case "student_photo": {
      const [s] = await tx
        .select({ id: students.id, userId: students.userId })
        .from(students)
        .where(and(eq(students.photoFileId, file.id), isNull(students.deletedAt)))
        .limit(1);
      if (!s) return false;
      if (user.role === "student") return s.userId === user.id && (await can(user, "students.view"));
      if (user.role === "teacher" && (await can(user, "students.view"))) {
        const tid = await teacherIdFor(tx, user.id);
        return tid ? teacherCoversStudent(tx, tid, s.id) : false;
      }
      return false;
    }
    case "teacher_photo": {
      const [t] = await tx
        .select({ id: teachers.id, userId: teachers.userId })
        .from(teachers)
        .where(and(eq(teachers.photoFileId, file.id), isNull(teachers.deletedAt)))
        .limit(1);
      return !!t && t.userId === user.id && (await can(user, "teachers.view"));
    }
    case "student_document":
    case "teacher_document":
    case "certificate":
    case "admission_document":
    case "transfer_certificate": {
      const [d] = await tx
        .select({
          studentId: documents.studentId,
          teacherId: documents.teacherId,
          visibleToStudent: documents.visibleToStudent,
        })
        .from(documents)
        .where(and(eq(documents.fileId, file.id), isNull(documents.deletedAt)))
        .limit(1);
      if (!d || !(await can(user, "documents.view"))) return false;
      if (user.role === "student" && d.studentId) {
        const [s] = await tx
          .select({ userId: students.userId })
          .from(students)
          .where(eq(students.id, d.studentId))
          .limit(1);
        return d.visibleToStudent && s?.userId === user.id;
      }
      if (user.role === "teacher" && d.teacherId) {
        const tid = await teacherIdFor(tx, user.id);
        return tid === d.teacherId;
      }
      return false;
    }
    default:
      // notice_attachment and others get explicit rules when their module ships.
      return false;
  }
}

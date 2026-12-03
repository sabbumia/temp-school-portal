import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db, type DbOrTx } from "@/db/client";
import {
  classes,
  families,
  sections,
  studentEnrollments,
  studentHistory,
  students,
  teacherAssignments,
  users,
} from "@/db/schema";
import { can } from "@/lib/authorize";
import type { CurrentUser } from "@/lib/current-user";
import { likePattern, type ListParams } from "@/lib/list-params";
import { getCurrentSession } from "@/lib/school";
import { phoneDigits } from "@/lib/validators";
import { teacherIdFor } from "@/features/files/access";
import type { DuplicateProbe, ExistingStudent } from "./duplicates";
import { projectFamily, projectStudent, type ViewLevel } from "./visibility";

/**
 * Student reads. Every function scopes the QUERY itself (blueprint 4.4 step 4):
 * a teacher only gets rows from sections they teach this session, a student only
 * their own row, Admin everything.
 */

export const NIL_UUID = "00000000-0000-0000-0000-000000000000";

/** Section ids a teacher teaches in the given session (class teacher or subject teacher). */
export async function teacherSectionIds(tx: DbOrTx, teacherId: string, sessionId: string): Promise<string[]> {
  const [asClassTeacher, asSubjectTeacher] = await Promise.all([
    tx
      .select({ id: sections.id })
      .from(sections)
      .where(and(eq(sections.sessionId, sessionId), eq(sections.classTeacherId, teacherId))),
    tx
      .select({ id: teacherAssignments.sectionId })
      .from(teacherAssignments)
      .where(and(eq(teacherAssignments.sessionId, sessionId), eq(teacherAssignments.teacherId, teacherId))),
  ]);
  return [...new Set([...asClassTeacher.map((r) => r.id), ...asSubjectTeacher.map((r) => r.id)])];
}

export interface StudentScope {
  level: ViewLevel;
  teacherId: string | null;
  sessionId: string | null;
  sectionIds: string[];
}

export async function resolveScope(user: CurrentUser): Promise<StudentScope> {
  const session = await getCurrentSession();
  const sessionId = session?.id ?? null;
  if (user.role === "admin") return { level: "admin", teacherId: null, sessionId, sectionIds: [] };
  if (user.role === "teacher") {
    const teacherId = await teacherIdFor(db, user.id);
    const sectionIds = teacherId && sessionId ? await teacherSectionIds(db, teacherId, sessionId) : [];
    return { level: "teacher", teacherId, sessionId, sectionIds };
  }
  return { level: "student", teacherId: null, sessionId, sectionIds: [] };
}

export async function listFilterOptions() {
  const session = await getCurrentSession();
  const [classRows, sectionRows] = await Promise.all([
    db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(eq(classes.isActive, true))
      .orderBy(classes.levelOrder),
    session
      ? db
          .select({ id: sections.id, name: sections.name, className: classes.name })
          .from(sections)
          .innerJoin(classes, eq(classes.id, sections.classId))
          .where(eq(sections.sessionId, session.id))
          .orderBy(classes.levelOrder, sections.name)
      : Promise.resolve([]),
  ]);
  return { classes: classRows, sections: sectionRows };
}

export async function listStudents(scope: StudentScope, params: ListParams) {
  if (scope.level === "student") return { rows: [], total: 0 };
  if (scope.level === "teacher" && scope.sectionIds.length === 0) return { rows: [], total: 0 };

  const conditions: (SQL | undefined)[] = [];
  const archivedView = scope.level === "admin" && params.filters.view === "archived";
  conditions.push(archivedView ? isNotNull(students.deletedAt) : isNull(students.deletedAt));
  if (params.filters.status) conditions.push(eq(students.status, params.filters.status));
  if (params.filters.class) conditions.push(eq(studentEnrollments.classId, params.filters.class));
  if (params.filters.section) conditions.push(eq(studentEnrollments.sectionId, params.filters.section));
  if (scope.level === "teacher") conditions.push(inArray(studentEnrollments.sectionId, scope.sectionIds));

  if (params.q) {
    const pattern = likePattern(params.q);
    const digits = phoneDigits(params.q);
    conditions.push(
      or(
        ilike(students.fullName, pattern),
        ilike(students.studentCode, pattern),
        ilike(students.admissionNo, pattern),
        // Only Admin may search by guardian phone (teachers never see it).
        scope.level === "admin" && digits.length >= 4
          ? sql`regexp_replace(${families.guardianPhone}, '[^0-9]', '', 'g') like ${`%${digits}%`}`
          : undefined,
      ),
    );
  }
  const where = and(...conditions);
  const enrollmentOn = and(
    eq(studentEnrollments.studentId, students.id),
    eq(studentEnrollments.sessionId, scope.sessionId ?? NIL_UUID),
  );

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: students.id,
        studentCode: students.studentCode,
        admissionNo: students.admissionNo,
        fullName: students.fullName,
        gender: students.gender,
        status: students.status,
        photoFileId: students.photoFileId,
        guardianPhone: scope.level === "admin" ? families.guardianPhone : sql<string | null>`null`,
        className: classes.name,
        sectionName: sections.name,
        rollNo: studentEnrollments.rollNo,
        deletedAt: students.deletedAt,
      })
      .from(students)
      .innerJoin(families, eq(families.id, students.familyId))
      .leftJoin(studentEnrollments, enrollmentOn)
      .leftJoin(classes, eq(classes.id, studentEnrollments.classId))
      .leftJoin(sections, eq(sections.id, studentEnrollments.sectionId))
      .where(where)
      .orderBy(
        asc(classes.levelOrder),
        asc(sections.name),
        asc(studentEnrollments.rollNo),
        asc(students.fullName),
        asc(students.id),
      )
      .limit(params.size)
      .offset(params.offset),
    db
      .select({ n: count() })
      .from(students)
      .innerJoin(families, eq(families.id, students.familyId))
      .leftJoin(studentEnrollments, enrollmentOn)
      .where(where),
  ]);
  return { rows, total: Number(totalRows[0]?.n ?? 0) };
}

export type StudentListRow = Awaited<ReturnType<typeof listStudents>>["rows"][number];


/** Loads one student reduced to what the viewer may see; null when not allowed. */
export async function getStudentForView(user: CurrentUser, studentId: string) {
  const scope = await resolveScope(user);
  if (!(await can(user, "students.view"))) return null;
  const [row] = await db
    .select({ student: students, family: families })
    .from(students)
    .innerJoin(families, eq(families.id, students.familyId))
    .where(eq(students.id, studentId))
    .limit(1);
  if (!row) return null;
  if (scope.level !== "admin" && row.student.deletedAt) return null;

  if (scope.level === "student") {
    if (row.student.userId !== user.id) return null;
  } else if (scope.level === "teacher") {
    if (!scope.sessionId || scope.sectionIds.length === 0) return null;
    const [enrolled] = await db
      .select({ id: studentEnrollments.id })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.studentId, studentId),
          eq(studentEnrollments.sessionId, scope.sessionId),
          inArray(studentEnrollments.sectionId, scope.sectionIds),
        ),
      )
      .limit(1);
    if (!enrolled) return null;
  }

  const [enrollmentRows, siblings, loginRows] = await Promise.all([
    db
      .select({
        id: studentEnrollments.id,
        rollNo: studentEnrollments.rollNo,
        status: studentEnrollments.status,
        classId: studentEnrollments.classId,
        sectionId: studentEnrollments.sectionId,
        className: classes.name,
        sectionName: sections.name,
      })
      .from(studentEnrollments)
      .innerJoin(classes, eq(classes.id, studentEnrollments.classId))
      .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
      .where(
        and(
          eq(studentEnrollments.studentId, studentId),
          eq(studentEnrollments.sessionId, scope.sessionId ?? NIL_UUID),
        ),
      )
      .limit(1),
    // Siblings are an Admin convenience. Teachers and students never see other students.
    scope.level === "admin"
      ? db
          .select({ id: students.id, fullName: students.fullName, studentCode: students.studentCode })
          .from(students)
          .where(
            and(
              eq(students.familyId, row.student.familyId),
              isNull(students.deletedAt),
              sql`${students.id} <> ${studentId}`,
            ),
          )
          .orderBy(students.fullName)
      : Promise.resolve([]),
    scope.level === "admin" && row.student.userId
      ? db
          .select({
            username: users.username,
            status: users.status,
            lastLoginAt: users.lastLoginAt,
            mustChangePassword: users.mustChangePassword,
          })
          .from(users)
          .where(eq(users.id, row.student.userId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  return {
    level: scope.level,
    student: projectStudent(row.student, scope.level),
    family: projectFamily(row.family, scope.level),
    enrollment: enrollmentRows[0] ?? null,
    siblings,
    login: loginRows[0] ?? null,
    archived: !!row.student.deletedAt,
  };
}

export async function getStudentHistory(studentId: string) {
  const rows = await db
    .select()
    .from(studentHistory)
    .where(eq(studentHistory.studentId, studentId))
    .orderBy(desc(studentHistory.eventDate), desc(studentHistory.createdAt));
  const sectionIds = [
    ...new Set(rows.flatMap((r) => [r.fromSectionId, r.toSectionId]).filter((x): x is string => !!x)),
  ];
  const labels = new Map<string, string>();
  if (sectionIds.length > 0) {
    const found = await db
      .select({ id: sections.id, name: sections.name, className: classes.name })
      .from(sections)
      .innerJoin(classes, eq(classes.id, sections.classId))
      .where(inArray(sections.id, sectionIds));
    for (const s of found) labels.set(s.id, `${s.className} ${s.name}`);
  }
  const actorIds = [...new Set(rows.map((r) => r.recordedBy).filter((x): x is string => !!x))];
  const actors = new Map<string, string>();
  if (actorIds.length > 0) {
    const found = await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, actorIds));
    for (const u of found) actors.set(u.id, u.name);
  }
  return rows.map((r) => ({
    id: r.id,
    eventType: r.eventType,
    eventDate: r.eventDate,
    details: r.details,
    from: r.fromSectionId ? (labels.get(r.fromSectionId) ?? null) : null,
    to: r.toSectionId ? (labels.get(r.toSectionId) ?? null) : null,
    by: r.recordedBy ? (actors.get(r.recordedBy) ?? null) : null,
  }));
}


/** Sections of the current session with how many students each holds (for placement). */
export async function placementOptions() {
  const session = await getCurrentSession();
  if (!session) return { session: null, sections: [] };
  const rows = await db
    .select({
      id: sections.id,
      name: sections.name,
      className: classes.name,
      capacity: sections.capacity,
      enrolled: sql<number>`count(${studentEnrollments.id}) filter (where ${studentEnrollments.status} = 'active')::int`,
    })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .leftJoin(studentEnrollments, eq(studentEnrollments.sectionId, sections.id))
    .where(eq(sections.sessionId, session.id))
    .groupBy(sections.id, classes.id)
    .orderBy(classes.levelOrder, sections.name);
  return { session, sections: rows };
}

/** Admin-only: families found by guardian phone, with their children, for linking at admission. */
export async function searchFamiliesByPhone(phone: string) {
  const digits = phoneDigits(phone);
  if (digits.length < 5) return [];
  const like = `%${digits}%`;
  const rows = await db
    .select({ family: families, studentName: students.fullName, studentCode: students.studentCode })
    .from(families)
    .leftJoin(students, and(eq(students.familyId, families.id), isNull(students.deletedAt)))
    .where(
      or(
        sql`regexp_replace(${families.guardianPhone}, '[^0-9]', '', 'g') like ${like}`,
        sql`regexp_replace(coalesce(${families.guardianAltPhone}, ''), '[^0-9]', '', 'g') like ${like}`,
      ),
    )
    .limit(60);
  const byFamily = new Map<string, { family: typeof families.$inferSelect; children: { name: string; code: string }[] }>();
  for (const r of rows) {
    const entry = byFamily.get(r.family.id) ?? { family: r.family, children: [] };
    if (r.studentName && r.studentCode) entry.children.push({ name: r.studentName, code: r.studentCode });
    byFamily.set(r.family.id, entry);
  }
  return [...byFamily.values()].slice(0, 10);
}

const candidateColumns = {
  id: students.id,
  studentCode: students.studentCode,
  fullName: students.fullName,
  dateOfBirth: students.dateOfBirth,
  birthRegistrationNo: students.birthRegistrationNo,
  familyId: students.familyId,
  guardianPhone: families.guardianPhone,
  guardianAltPhone: families.guardianAltPhone,
  deletedAt: students.deletedAt,
};

function toExisting(r: {
  id: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  birthRegistrationNo: string | null;
  familyId: string;
  guardianPhone: string;
  guardianAltPhone: string | null;
  deletedAt: Date | null;
}): ExistingStudent {
  const { deletedAt, ...rest } = r;
  return { ...rest, archived: !!deletedAt };
}

/** A narrow candidate list for one admission: anything that could plausibly match. */
export async function duplicateCandidates(tx: DbOrTx, probe: DuplicateProbe): Promise<ExistingStudent[]> {
  const digits = phoneDigits(probe.guardianPhone);
  const rows = await tx
    .select(candidateColumns)
    .from(students)
    .innerJoin(families, eq(families.id, students.familyId))
    .where(
      or(
        probe.birthRegistrationNo ? eq(students.birthRegistrationNo, probe.birthRegistrationNo) : undefined,
        eq(students.dateOfBirth, probe.dateOfBirth),
        probe.familyId ? eq(students.familyId, probe.familyId) : undefined,
        digits.length >= 7
          ? sql`right(regexp_replace(${families.guardianPhone}, '[^0-9]', '', 'g'), 7) = ${digits.slice(-7)}`
          : undefined,
        sql`similarity(${students.fullName}, ${probe.fullName}) > 0.5`,
      ),
    )
    .limit(200);
  return rows.map(toExisting);
}

/** Everyone, for checking a whole import file in memory. */
export async function allDuplicateCandidates(tx: DbOrTx): Promise<ExistingStudent[]> {
  const rows = await tx.select(candidateColumns).from(students).innerJoin(families, eq(families.id, students.familyId));
  return rows.map(toExisting);
}

export async function studentCountsByStatus() {
  const rows = await db
    .select({ status: students.status, n: count() })
    .from(students)
    .where(isNull(students.deletedAt))
    .groupBy(students.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<string, number>;
}


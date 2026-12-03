import "server-only";
import { and, asc, count, eq, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { classes, sections, teacherAssignments, teachers, users } from "@/db/schema";
import { can } from "@/lib/authorize";
import type { CurrentUser } from "@/lib/current-user";
import { likePattern, type ListParams } from "@/lib/list-params";
import { getCurrentSession } from "@/lib/school";
import { teacherIdFor } from "@/features/files/access";

/**
 * Teacher reads. Admin sees every teacher; a teacher sees only their own record
 * (blueprint 4.3: teachers.view = Own). National ID, salary and login details
 * are Admin-only and are never selected for a teacher's own view.
 */

export async function listTeachers(params: ListParams) {
  const conditions: (SQL | undefined)[] = [
    params.filters.view === "archived" ? isNotNull(teachers.deletedAt) : isNull(teachers.deletedAt),
  ];
  if (params.filters.status) conditions.push(eq(teachers.employmentStatus, params.filters.status));
  if (params.q) {
    const pattern = likePattern(params.q);
    conditions.push(
      or(
        ilike(teachers.fullName, pattern),
        ilike(teachers.employeeId, pattern),
        ilike(teachers.designation, pattern),
        ilike(teachers.phone, pattern),
      ),
    );
  }
  const where = and(...conditions);
  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: teachers.id,
        employeeId: teachers.employeeId,
        fullName: teachers.fullName,
        designation: teachers.designation,
        phone: teachers.phone,
        employmentStatus: teachers.employmentStatus,
        photoFileId: teachers.photoFileId,
        isPublic: teachers.isPublic,
        deletedAt: teachers.deletedAt,
      })
      .from(teachers)
      .where(where)
      .orderBy(asc(teachers.fullName), asc(teachers.id))
      .limit(params.size)
      .offset(params.offset),
    db.select({ n: count() }).from(teachers).where(where),
  ]);
  return { rows, total: Number(totalRows[0]?.n ?? 0) };
}

export type TeacherListRow = Awaited<ReturnType<typeof listTeachers>>["rows"][number];

/** Section ids and subject names this teacher covers in the current session. */
export async function teacherLoad(teacherId: string) {
  const session = await getCurrentSession();
  if (!session) return { session: null, classTeacherOf: [], subjects: [] };
  const [classTeacherOf, subjects] = await Promise.all([
    db
      .select({ id: sections.id, name: sections.name, className: classes.name })
      .from(sections)
      .innerJoin(classes, eq(classes.id, sections.classId))
      .where(and(eq(sections.sessionId, session.id), eq(sections.classTeacherId, teacherId)))
      .orderBy(classes.levelOrder, sections.name),
    db
      .select({
        id: teacherAssignments.id,
        sectionId: sections.id,
        sectionName: sections.name,
        className: classes.name,
        subjectId: teacherAssignments.subjectId,
      })
      .from(teacherAssignments)
      .innerJoin(sections, eq(sections.id, teacherAssignments.sectionId))
      .innerJoin(classes, eq(classes.id, sections.classId))
      .where(and(eq(teacherAssignments.sessionId, session.id), eq(teacherAssignments.teacherId, teacherId)))
      .orderBy(classes.levelOrder, sections.name),
  ]);
  return { session, classTeacherOf, subjects };
}

/** One teacher for display, or null when the viewer may not see them. */
export async function getTeacherForView(user: CurrentUser, teacherId: string) {
  if (!(await can(user, "teachers.view"))) return null;
  const isAdmin = user.role === "admin";
  if (!isAdmin) {
    const own = await teacherIdFor(db, user.id);
    if (!own || own !== teacherId) return null;
  }
  const [row] = await db.select().from(teachers).where(eq(teachers.id, teacherId)).limit(1);
  if (!row || (row.deletedAt && !isAdmin)) return null;

  const loginRows =
    isAdmin && row.userId
      ? await db
          .select({
            username: users.username,
            status: users.status,
            lastLoginAt: users.lastLoginAt,
            mustChangePassword: users.mustChangePassword,
          })
          .from(users)
          .where(eq(users.id, row.userId))
          .limit(1)
      : [];

  // Identity numbers and internal fields are removed, not blanked, outside Admin.
  const { nationalIdNo, createdBy, deletedBy, ...safe } = row;
  const teacher = isAdmin ? row : (safe as Partial<typeof row>);
  void nationalIdNo;
  void createdBy;
  void deletedBy;
  return {
    isAdmin,
    teacher,
    archived: !!row.deletedAt,
    login: loginRows[0] ?? null,
    load: await teacherLoad(teacherId),
  };
}

export async function teacherCountsByStatus() {
  const rows = await db
    .select({ status: teachers.employmentStatus, n: count() })
    .from(teachers)
    .where(isNull(teachers.deletedAt))
    .groupBy(teachers.employmentStatus);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<string, number>;
}

/** Teachers who can be picked as class teacher or subject teacher: active and not archived. */
export async function assignableTeachers() {
  return db
    .select({ id: teachers.id, fullName: teachers.fullName, employeeId: teachers.employeeId })
    .from(teachers)
    .where(and(isNull(teachers.deletedAt), sql`${teachers.employmentStatus} in ('active', 'on_leave')`))
    .orderBy(teachers.fullName);
}

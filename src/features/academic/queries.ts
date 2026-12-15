import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { academicSessions, classes, sections, studentEnrollments, teachers } from "@/db/schema";

/* ------------------------------------------------------------------ */
/* Sessions                                                           */
/* ------------------------------------------------------------------ */

export async function listSessions() {
  return db.select().from(academicSessions).orderBy(desc(academicSessions.startDate));
}

export async function getSession(id: string) {
  const [row] = await db.select().from(academicSessions).where(eq(academicSessions.id, id)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Classes                                                            */
/* ------------------------------------------------------------------ */

export async function listClasses() {
  return db
    .select({
      id: classes.id,
      name: classes.name,
      code: classes.code,
      levelOrder: classes.levelOrder,
      promotesToClassId: classes.promotesToClassId,
      promotesToName: sql<string | null>`(select c2.name from ${classes} c2 where c2.id = ${classes.promotesToClassId})`,
      isActive: classes.isActive,
    })
    .from(classes)
    .orderBy(asc(classes.levelOrder));
}

export async function getClass(id: string) {
  const [row] = await db.select().from(classes).where(eq(classes.id, id)).limit(1);
  return row ?? null;
}

export async function classOptions() {
  return db.select({ id: classes.id, name: classes.name }).from(classes).where(eq(classes.isActive, true)).orderBy(asc(classes.levelOrder));
}

/* ------------------------------------------------------------------ */
/* Sections                                                           */
/* ------------------------------------------------------------------ */

export async function listSections(sessionId?: string, classId?: string) {
  return db
    .select({
      id: sections.id,
      sessionId: sections.sessionId,
      sessionName: academicSessions.name,
      classId: sections.classId,
      className: classes.name,
      name: sections.name,
      capacity: sections.capacity,
      classTeacherId: sections.classTeacherId,
      classTeacherName: teachers.fullName,
      room: sections.room,
      enrolled: sql<number>`(select count(*)::int from ${studentEnrollments} e where e.section_id = ${sections.id} and e.status = 'active')`,
    })
    .from(sections)
    .innerJoin(academicSessions, eq(academicSessions.id, sections.sessionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .leftJoin(teachers, eq(teachers.id, sections.classTeacherId))
    .where(and(sessionId ? eq(sections.sessionId, sessionId) : undefined, classId ? eq(sections.classId, classId) : undefined))
    .orderBy(asc(classes.levelOrder), asc(sections.name));
}

export async function getSection(id: string) {
  const [row] = await db.select().from(sections).where(eq(sections.id, id)).limit(1);
  return row ?? null;
}

export async function sectionOptions(sessionId: string) {
  return db
    .select({ id: sections.id, label: sql<string>`${classes.name} || ' ' || ${sections.name}` })
    .from(sections)
    .innerJoin(classes, eq(classes.id, sections.classId))
    .where(eq(sections.sessionId, sessionId))
    .orderBy(asc(classes.levelOrder), asc(sections.name));
}

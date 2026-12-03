import "server-only";
import { and, desc, eq, exists, gt, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { noticeTargets, notices, sections, teacherAssignments } from "@/db/schema";

/**
 * Who may see which notice (blueprint 6.7). A notice is visible when it is
 * published, inside its publish/expiry window, and at least one target row
 * matches the viewer (rows are combined with OR; a row with only `audience`
 * means everyone in that audience). The filter runs in the query itself.
 */

const livePublished = (now: Date): SQL =>
  and(
    eq(notices.status, "published"),
    isNull(notices.deletedAt),
    or(isNull(notices.publishAt), lte(notices.publishAt, now)),
    or(isNull(notices.expiresAt), gt(notices.expiresAt, now)),
  ) as SQL;

export interface NoticeRow {
  id: string;
  title: string;
  body: string;
  noticeType: string;
  isPinned: boolean;
  publishAt: Date | null;
  createdAt: Date;
}

const noticeColumns = {
  id: notices.id,
  title: notices.title,
  body: notices.body,
  noticeType: notices.noticeType,
  isPinned: notices.isPinned,
  publishAt: notices.publishAt,
  createdAt: notices.createdAt,
};

/** Notices a student can see: their own class and section, or addressed to them. */
export async function noticesForStudent(
  viewer: { studentId: string; classId: string | null; sectionId: string | null },
  limit = 5,
): Promise<NoticeRow[]> {
  const now = new Date();
  const match = exists(
    db
      .select({ one: sql`1` })
      .from(noticeTargets)
      .where(
        and(
          eq(noticeTargets.noticeId, notices.id),
          eq(noticeTargets.audience, "student"),
          or(
            eq(noticeTargets.studentId, viewer.studentId),
            and(
              isNull(noticeTargets.studentId),
              viewer.classId
                ? or(isNull(noticeTargets.classId), eq(noticeTargets.classId, viewer.classId))
                : isNull(noticeTargets.classId),
              viewer.sectionId
                ? or(isNull(noticeTargets.sectionId), eq(noticeTargets.sectionId, viewer.sectionId))
                : isNull(noticeTargets.sectionId),
            ),
          ),
        ),
      ),
  );
  return db
    .select(noticeColumns)
    .from(notices)
    .where(and(livePublished(now), match))
    .orderBy(desc(notices.isPinned), desc(notices.publishAt), desc(notices.createdAt))
    .limit(limit);
}

/** Notices a teacher can see: for all teachers, for them, or for a class they teach. */
export async function noticesForTeacher(teacherId: string, limit = 5): Promise<NoticeRow[]> {
  const now = new Date();

  const taughtClassIds = db
    .select({ id: sections.classId })
    .from(teacherAssignments)
    .innerJoin(sections, eq(sections.id, teacherAssignments.sectionId))
    .where(eq(teacherAssignments.teacherId, teacherId));
  const classTeacherClassIds = db
    .select({ id: sections.classId })
    .from(sections)
    .where(eq(sections.classTeacherId, teacherId));

  const match = exists(
    db
      .select({ one: sql`1` })
      .from(noticeTargets)
      .where(
        and(
          eq(noticeTargets.noticeId, notices.id),
          eq(noticeTargets.audience, "teacher"),
          or(
            eq(noticeTargets.teacherId, teacherId),
            and(
              isNull(noticeTargets.teacherId),
              or(
                isNull(noticeTargets.classId),
                inArray(noticeTargets.classId, taughtClassIds),
                inArray(noticeTargets.classId, classTeacherClassIds),
              ),
            ),
          ),
        ),
      ),
  );
  return db
    .select(noticeColumns)
    .from(notices)
    .where(and(livePublished(now), match))
    .orderBy(desc(notices.isPinned), desc(notices.publishAt), desc(notices.createdAt))
    .limit(limit);
}

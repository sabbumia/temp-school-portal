import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { classes, sections, subjects, teachers, timetableEntries, timetablePeriods } from "@/db/schema";

export async function listPeriods() {
  return db.select().from(timetablePeriods).orderBy(asc(timetablePeriods.sortOrder));
}

export async function listEntries(sessionId?: string, sectionId?: string) {
  return db
    .select({ id: timetableEntries.id, sessionId: timetableEntries.sessionId, sectionId: timetableEntries.sectionId, sectionName: sections.name, className: classes.name, dayOfWeek: timetableEntries.dayOfWeek, periodId: timetableEntries.periodId, periodName: timetablePeriods.name, startTime: timetablePeriods.startTime, endTime: timetablePeriods.endTime, subjectId: timetableEntries.subjectId, subjectName: subjects.name, teacherId: timetableEntries.teacherId, teacherName: teachers.fullName, room: timetableEntries.room })
    .from(timetableEntries)
    .innerJoin(sections, eq(sections.id, timetableEntries.sectionId))
    .innerJoin(classes, eq(classes.id, sections.classId))
    .innerJoin(timetablePeriods, eq(timetablePeriods.id, timetableEntries.periodId))
    .innerJoin(subjects, eq(subjects.id, timetableEntries.subjectId))
    .innerJoin(teachers, eq(teachers.id, timetableEntries.teacherId))
    .where(and(sessionId ? eq(timetableEntries.sessionId, sessionId) : undefined, sectionId ? eq(timetableEntries.sectionId, sectionId) : undefined))
    .orderBy(asc(timetableEntries.dayOfWeek), asc(timetablePeriods.sortOrder));
}

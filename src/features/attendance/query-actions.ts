"use server";

import { z } from "zod";
import { AppError } from "@/lib/action-result";
import { getCurrentSession } from "@/lib/school";
import { secureQuery } from "@/lib/secure-query";
import { getTeacherByUserId } from "@/features/dashboard/teacher-queries";
import { dailyAttendanceSummary, sectionAttendance, sectionStudents, teacherSections } from "./queries";
import { attendanceCorrectionsForDate } from "./queries2";
import type { CurrentUser } from "@/lib/current-user";

/**
 * Attendance reads that the admin view and the teacher grid fetch after mount
 * (changing the date, opening a section). Each one is a public endpoint, so it
 * carries the permission the matching page already requires.
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

/**
 * A permission check alone is not enough for section reads: `attendance.view` is
 * a teacher default, and the section id arrives from the client. The page only
 * lists a teacher's own sections, so the action re-checks that scope here rather
 * than trusting the id. Admins read across the school and skip the check.
 */
async function assertSectionVisible(user: CurrentUser, sectionId: string): Promise<void> {
  if (user.role === "admin") return;

  const session = await getCurrentSession();
  if (!session) throw new AppError("INVALID_STATE", "There is no current session.");

  const teacher = await getTeacherByUserId(user.id);
  if (!teacher) throw new AppError("FORBIDDEN", "Your teacher profile is not linked.");

  const mine = await teacherSections(teacher.id, session.id);
  if (!mine.some((s) => s.id === sectionId)) {
    throw new AppError("FORBIDDEN", "That section is not assigned to you.");
  }
}

/**
 * School-wide figures for the admin view. `attendance.view` would be too loose:
 * teachers hold it by default and this covers every section, so it sits behind
 * the correction permission that the admin attendance page already requires.
 */
export const dailyAttendanceSummaryQuery = secureQuery("attendance.daily_summary", {
  permission: "attendance.correct",
  schema: z.object({ sessionId: z.uuid(), date: isoDate }),
  handler: ({ sessionId, date }) => dailyAttendanceSummary(sessionId, date),
});

export const sectionStudentsQuery = secureQuery("attendance.section_students", {
  permission: "attendance.view",
  schema: z.object({ sectionId: z.uuid() }),
  handler: async ({ sectionId }, user) => {
    await assertSectionVisible(user, sectionId);
    return sectionStudents(sectionId);
  },
});

export const sectionAttendanceQuery = secureQuery("attendance.section_attendance", {
  permission: "attendance.view",
  schema: z.object({ sectionId: z.uuid(), date: isoDate }),
  handler: async ({ sectionId, date }, user) => {
    await assertSectionVisible(user, sectionId);
    return sectionAttendance(sectionId, date);
  },
});

export const attendanceCorrectionsQuery = secureQuery("attendance.corrections", {
  permission: "attendance.correct",
  schema: z.object({ date: isoDate }),
  handler: ({ date }) => attendanceCorrectionsForDate(date),
});

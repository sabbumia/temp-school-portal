"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { attendanceCorrections, studentAttendance } from "@/db/schema";
import { isWithinEditWindow } from "./queries";
import { correctAttendanceSchema, markAttendanceSchema } from "./schemas";

export const markAttendanceAction = secureAction("attendance.mark", {
  permission: "attendance.mark",
  rateLimitPerMinute: 30,
  schema: markAttendanceSchema,
  handler: async (input, { tx, audit, user }) => {
    const withinWindow = await isWithinEditWindow(input.date);
    if (!withinWindow) {
      const { can } = await import("@/lib/authorize");
      const { getCurrentUser } = await import("@/lib/current-user");
      const u = await getCurrentUser();
      if (!u || !(await can(u, "attendance.correct"))) throw new AppError("INVALID_STATE", "The edit window for this date has closed. Only Admin can correct it.");
    }

    for (const r of input.records) {
      await tx.insert(studentAttendance).values({ enrollmentId: r.enrollmentId, attendanceDate: input.date, status: r.status, remark: r.remark ?? null, markedBy: user.id })
        .onConflictDoUpdate({ target: [studentAttendance.enrollmentId, studentAttendance.attendanceDate], set: { status: r.status, remark: r.remark ?? null, markedBy: user.id } });
    }
    await audit({ action: "attendance.mark", module: "attendance", recordType: "student_attendance", summary: `Marked attendance for section on ${input.date}`, newData: { date: input.date, count: input.records.length } });
    revalidatePath("/teacher/attendance");
    revalidatePath("/admin/attendance");
    return { count: input.records.length };
  },
});

export const correctAttendanceAction = secureAction("attendance.correct", {
  permission: "attendance.correct",
  rateLimitPerMinute: 20,
  schema: correctAttendanceSchema,
  handler: async (input, { tx, audit, user }) => {
    const [row] = await tx.select({ id: studentAttendance.id, status: studentAttendance.status, enrollmentId: studentAttendance.enrollmentId, attendanceDate: studentAttendance.attendanceDate })
      .from(studentAttendance).where(eq(studentAttendance.id, input.attendanceId)).limit(1);
    if (!row) throw new AppError("NOT_FOUND", "Attendance record not found.");
    await tx.update(studentAttendance).set({ status: input.newStatus }).where(eq(studentAttendance.id, input.attendanceId));
    await tx.insert(attendanceCorrections).values({ attendanceId: input.attendanceId, oldStatus: row.status, newStatus: input.newStatus, reason: input.reason, correctedBy: user.id });
    await audit({ action: "attendance.correct", module: "attendance", recordType: "attendance_correction", summary: `Corrected attendance: ${row.status} → ${input.newStatus}`, newData: { reason: input.reason } });
    revalidatePath("/admin/attendance");
    return { id: input.attendanceId };
  },
});

import { z } from "zod";
import { isoDate } from "@/lib/validators";

export const ATTENDANCE_STATUSES = ["present", "absent", "late", "leave"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const TEACHER_ATTENDANCE_STATUSES = ["present", "absent", "late", "leave", "half_day"] as const;

export const LEAVE_TYPES = ["casual", "sick", "unpaid", "other"] as const;
export const LEAVE_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;

export const EVENT_TYPES = ["holiday", "exam", "event", "closure", "meeting"] as const;

/* ------------------------------------------------------------------ */
/* Student Attendance                                                 */
/* ------------------------------------------------------------------ */

export const markAttendanceSchema = z.object({
  sectionId: z.uuid(),
  date: isoDate("date"),
  records: z.array(
    z.object({
      enrollmentId: z.uuid(),
      status: z.enum(ATTENDANCE_STATUSES),
      remark: z.string().max(200).optional(),
    }),
  ).min(1),
});

export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;

export const correctAttendanceSchema = z.object({
  attendanceId: z.uuid(),
  newStatus: z.enum(ATTENDANCE_STATUSES),
  reason: z.string().trim().min(5, "Give a reason (at least 5 characters)").max(500),
});

/* ------------------------------------------------------------------ */
/* Teacher Attendance                                                 */
/* ------------------------------------------------------------------ */

export const markTeacherAttendanceSchema = z.object({
  date: isoDate("date"),
  records: z.array(
    z.object({
      teacherId: z.uuid(),
      status: z.enum(TEACHER_ATTENDANCE_STATUSES),
      checkInTime: z.string().optional(),
      checkOutTime: z.string().optional(),
      remark: z.string().max(200).optional(),
    }),
  ).min(1),
});

/* ------------------------------------------------------------------ */
/* Leave Requests                                                     */
/* ------------------------------------------------------------------ */

export const createLeaveSchema = z
  .object({
    leaveType: z.enum(LEAVE_TYPES, { message: "Choose a leave type" }),
    fromDate: isoDate("from date"),
    toDate: isoDate("to date"),
    reason: z.string().trim().min(5, "Give a reason").max(500),
  })
  .refine((v) => v.toDate >= v.fromDate, { message: "To date must be on or after from date", path: ["toDate"] });

export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;

export const decideLeaveSchema = z.object({
  id: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(500).optional(),
});

/* ------------------------------------------------------------------ */
/* Academic Events                                                    */
/* ------------------------------------------------------------------ */

export const createEventSchema = z
  .object({
    sessionId: z.uuid("Choose a session"),
    title: z.string().trim().min(2, "Enter a title").max(200),
    eventType: z.enum(EVENT_TYPES, { message: "Choose a type" }),
    startDate: isoDate("start date"),
    endDate: isoDate("end date"),
    description: z.string().max(1000).optional(),
    isSchoolClosed: z.boolean(),
  })
  .refine((v) => v.endDate >= v.startDate, { message: "End date must be on or after start date", path: ["endDate"] });

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = createEventSchema.extend({ id: z.uuid() });

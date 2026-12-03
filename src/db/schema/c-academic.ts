import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  text,
  time,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { pk, timestamps, tstz } from "./_helpers";
import { users } from "./a-identity";
import { students, teachers } from "./b-people";

/* ------------------------------------------------------------------ */
/* Group C: academic structure, enrollment and attendance              */
/* ------------------------------------------------------------------ */

export const academicSessions = pgTable(
  "academic_sessions",
  {
    id: pk(),
    name: text("name").notNull().unique(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    isCurrent: boolean("is_current").notNull().default(false),
    status: text("status").notNull().default("planned"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("academic_sessions_one_current")
      .on(t.isCurrent)
      .where(sql`${t.isCurrent} = true`),
    check("academic_sessions_dates_check", sql`${t.endDate} > ${t.startDate}`),
    check(
      "academic_sessions_status_check",
      sql`${t.status} in ('planned', 'active', 'closed')`,
    ),
  ],
);

export const classes = pgTable("classes", {
  id: pk(),
  name: text("name").notNull().unique(),
  code: text("code").notNull(),
  levelOrder: integer("level_order").notNull().unique(),
  promotesToClassId: uuid("promotes_to_class_id").references(
    (): AnyPgColumn => classes.id,
    { onDelete: "restrict" },
  ),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

export const sections = pgTable(
  "sections",
  {
    id: pk(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    capacity: integer("capacity"),
    classTeacherId: uuid("class_teacher_id").references(() => teachers.id, {
      onDelete: "restrict",
    }),
    room: text("room"),
    ...timestamps,
  },
  (t) => [
    unique("sections_session_class_name_unique").on(t.sessionId, t.classId, t.name),
    // Target for the composite FK from student_enrollments.
    unique("sections_id_session_class_unique").on(t.id, t.sessionId, t.classId),
    index("sections_class_teacher_idx").on(t.classTeacherId),
    check("sections_capacity_check", sql`${t.capacity} is null or ${t.capacity} > 0`),
  ],
);

export const subjects = pgTable(
  "subjects",
  {
    id: pk(),
    name: text("name").notNull(),
    nameBn: text("name_bn"),
    code: text("code").notNull().unique(),
    subjectType: text("subject_type").notNull().default("core"),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check(
      "subjects_type_check",
      sql`${t.subjectType} in ('core', 'optional', 'co_curricular')`,
    ),
  ],
);

export const classSubjects = pgTable(
  "class_subjects",
  {
    id: pk(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    isOptional: boolean("is_optional").notNull().default(false),
    fullMarks: numeric("full_marks", { precision: 6, scale: 2 }).notNull(),
    passMarks: numeric("pass_marks", { precision: 6, scale: 2 }).notNull(),
    countsInTotal: boolean("counts_in_total").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    unique("class_subjects_unique").on(t.sessionId, t.classId, t.subjectId),
    check("class_subjects_marks_check", sql`${t.passMarks} <= ${t.fullMarks}`),
  ],
);

export const teacherAssignments = pgTable(
  "teacher_assignments",
  {
    id: pk(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "restrict" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (t) => [
    unique("teacher_assignments_section_subject_unique").on(t.sectionId, t.subjectId),
    index("teacher_assignments_teacher_session_idx").on(t.teacherId, t.sessionId),
  ],
);

export const studentEnrollments = pgTable(
  "student_enrollments",
  {
    id: pk(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    sectionId: uuid("section_id").notNull(),
    rollNo: integer("roll_no"),
    status: text("status").notNull().default("active"),
    enrolledOn: date("enrolled_on", { mode: "string" }).notNull(),
    leftOn: date("left_on", { mode: "string" }),
    outcomeNote: text("outcome_note"),
    promotedFromEnrollmentId: uuid("promoted_from_enrollment_id").references(
      (): AnyPgColumn => studentEnrollments.id,
      { onDelete: "restrict" },
    ),
    ...timestamps,
  },
  (t) => [
    unique("student_enrollments_student_session_unique").on(t.studentId, t.sessionId),
    unique("student_enrollments_section_roll_unique").on(t.sectionId, t.rollNo),
    // Class and session can never disagree with the section.
    foreignKey({
      name: "student_enrollments_section_fk",
      columns: [t.sectionId, t.sessionId, t.classId],
      foreignColumns: [sections.id, sections.sessionId, sections.classId],
    }).onDelete("restrict"),
    index("student_enrollments_session_class_section_idx").on(
      t.sessionId,
      t.classId,
      t.sectionId,
    ),
    check(
      "student_enrollments_status_check",
      sql`${t.status} in ('active', 'promoted', 'repeated', 'graduated', 'transferred_out', 'withdrawn')`,
    ),
  ],
);

export const studentAttendance = pgTable(
  "student_attendance",
  {
    id: pk(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "restrict" }),
    attendanceDate: date("attendance_date", { mode: "string" }).notNull(),
    status: text("status").notNull(),
    remark: text("remark"),
    markedBy: uuid("marked_by").references(() => users.id, { onDelete: "restrict" }),
    markedAt: tstz("marked_at").notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [
    unique("student_attendance_enrollment_date_unique").on(
      t.enrollmentId,
      t.attendanceDate,
    ),
    index("student_attendance_date_idx").on(t.attendanceDate),
    index("student_attendance_enrollment_date_idx").on(
      t.enrollmentId,
      t.attendanceDate.desc(),
    ),
    check(
      "student_attendance_status_check",
      sql`${t.status} in ('present', 'absent', 'late', 'leave')`,
    ),
  ],
);

export const attendanceCorrections = pgTable(
  "attendance_corrections",
  {
    id: pk(),
    attendanceId: uuid("attendance_id")
      .notNull()
      .references(() => studentAttendance.id, { onDelete: "restrict" }),
    oldStatus: text("old_status").notNull(),
    newStatus: text("new_status").notNull(),
    reason: text("reason").notNull(),
    correctedBy: uuid("corrected_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    createdAt: tstz("created_at").notNull().defaultNow(),
  },
  (t) => [index("attendance_corrections_attendance_idx").on(t.attendanceId)],
);


export const teacherAttendance = pgTable(
  "teacher_attendance",
  {
    id: pk(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    attendanceDate: date("attendance_date", { mode: "string" }).notNull(),
    status: text("status").notNull(),
    checkInTime: time("check_in_time"),
    checkOutTime: time("check_out_time"),
    remark: text("remark"),
    markedBy: uuid("marked_by").references(() => users.id, { onDelete: "restrict" }),
    ...timestamps,
  },
  (t) => [
    unique("teacher_attendance_teacher_date_unique").on(
      t.teacherId,
      t.attendanceDate,
    ),
    check(
      "teacher_attendance_status_check",
      sql`${t.status} in ('present', 'absent', 'late', 'leave', 'half_day')`,
    ),
  ],
);

export const leaveRequests = pgTable(
  "leave_requests",
  {
    id: pk(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    leaveType: text("leave_type").notNull(),
    fromDate: date("from_date", { mode: "string" }).notNull(),
    toDate: date("to_date", { mode: "string" }).notNull(),
    reason: text("reason"),
    status: text("status").notNull().default("pending"),
    decidedBy: uuid("decided_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    decidedAt: tstz("decided_at"),
    decisionNote: text("decision_note"),
    ...timestamps,
  },
  (t) => [
    index("leave_requests_teacher_from_idx").on(t.teacherId, t.fromDate),
    index("leave_requests_status_idx").on(t.status),
    check("leave_requests_dates_check", sql`${t.toDate} >= ${t.fromDate}`),
    check(
      "leave_requests_type_check",
      sql`${t.leaveType} in ('casual', 'sick', 'unpaid', 'other')`,
    ),
    check(
      "leave_requests_status_check",
      sql`${t.status} in ('pending', 'approved', 'rejected', 'cancelled')`,
    ),
  ],
);

export const academicEvents = pgTable(
  "academic_events",
  {
    id: pk(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    eventType: text("event_type").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    description: text("description"),
    isSchoolClosed: boolean("is_school_closed").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...timestamps,
  },
  (t) => [
    index("academic_events_session_start_idx").on(t.sessionId, t.startDate),
    check("academic_events_dates_check", sql`${t.endDate} >= ${t.startDate}`),
    check(
      "academic_events_type_check",
      sql`${t.eventType} in ('holiday', 'exam', 'event', 'closure', 'meeting')`,
    ),
  ],
);


import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdOnly, pk, timestamps, tstz } from "./_helpers";
import { users } from "./a-identity";
import {
  academicSessions,
  classes,
  studentEnrollments,
  subjects,
} from "./c-academic";

/* ------------------------------------------------------------------ */
/* Group D: examinations, marks and results (offline exams)            */
/* ------------------------------------------------------------------ */

export const gradingScales = pgTable(
  "grading_scales",
  {
    id: pk(),
    name: text("name").notNull().unique(),
    description: text("description"),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    maxGradePoint: numeric("max_grade_point", { precision: 3, scale: 2 }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("grading_scales_one_default")
      .on(t.isDefault)
      .where(sql`${t.isDefault} = true`),
  ],
);

// The exclusion constraint that stops bands overlapping is in a custom SQL migration.
export const grades = pgTable(
  "grades",
  {
    id: pk(),
    gradingScaleId: uuid("grading_scale_id")
      .notNull()
      .references(() => gradingScales.id, { onDelete: "cascade" }),
    gradeLabel: text("grade_label").notNull(),
    minPercent: numeric("min_percent", { precision: 5, scale: 2 }).notNull(),
    maxPercent: numeric("max_percent", { precision: 5, scale: 2 }).notNull(),
    gradePoint: numeric("grade_point", { precision: 3, scale: 2 }),
    remark: text("remark"),
    isFail: boolean("is_fail").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    unique("grades_scale_label_unique").on(t.gradingScaleId, t.gradeLabel),
    check("grades_percent_check", sql`${t.minPercent} <= ${t.maxPercent}`),
  ],
);

export const examinations = pgTable(
  "examinations",
  {
    id: pk(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    examType: text("exam_type").notNull(),
    startDate: date("start_date", { mode: "string" }),
    endDate: date("end_date", { mode: "string" }),
    resultWeight: numeric("result_weight", { precision: 5, scale: 2 })
      .notNull()
      .default("100"),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...timestamps,
  },
  (t) => [
    unique("examinations_session_name_unique").on(t.sessionId, t.name),
    check(
      "examinations_type_check",
      sql`${t.examType} in ('class_test', 'midterm', 'term', 'final', 'annual', 'other')`,
    ),
  ],
);

export const examClasses = pgTable(
  "exam_classes",
  {
    id: pk(),
    examinationId: uuid("examination_id")
      .notNull()
      .references(() => examinations.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    gradingScaleId: uuid("grading_scale_id")
      .notNull()
      .references(() => gradingScales.id, { onDelete: "restrict" }),
    overallPassPercent: numeric("overall_pass_percent", { precision: 5, scale: 2 }),
    status: text("status").notNull().default("draft"),
    marksLockedAt: tstz("marks_locked_at"),
    publishedAt: tstz("published_at"),
    publishedBy: uuid("published_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    requireApproval: boolean("require_approval").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    unique("exam_classes_exam_class_unique").on(t.examinationId, t.classId),
    index("exam_classes_status_idx").on(t.status),
    check(
      "exam_classes_status_check",
      sql`${t.status} in ('draft', 'marks_entry', 'completed', 'published')`,
    ),
  ],
);

export const examSubjects = pgTable(
  "exam_subjects",
  {
    id: pk(),
    examClassId: uuid("exam_class_id")
      .notNull()
      .references(() => examClasses.id, { onDelete: "restrict" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    fullMarks: numeric("full_marks", { precision: 6, scale: 2 }).notNull(),
    passMarks: numeric("pass_marks", { precision: 6, scale: 2 }).notNull(),
    examDate: date("exam_date", { mode: "string" }),
    isOptional: boolean("is_optional").notNull().default(false),
    countsInTotal: boolean("counts_in_total").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    unique("exam_subjects_class_subject_unique").on(t.examClassId, t.subjectId),
    check("exam_subjects_marks_check", sql`${t.passMarks} <= ${t.fullMarks}`),
  ],
);

export const marks = pgTable(
  "marks",
  {
    id: pk(),
    examSubjectId: uuid("exam_subject_id")
      .notNull()
      .references(() => examSubjects.id, { onDelete: "restrict" }),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "restrict" }),
    markStatus: text("mark_status").notNull().default("pending"),
    marksObtained: numeric("marks_obtained", { precision: 6, scale: 2 }),
    enteredBy: uuid("entered_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    enteredAt: tstz("entered_at"),
    approvalStatus: text("approval_status").notNull().default("not_required"),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    isLocked: boolean("is_locked").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    unique("marks_subject_enrollment_unique").on(t.examSubjectId, t.enrollmentId),
    index("marks_enrollment_idx").on(t.enrollmentId),
    check(
      "marks_status_check",
      sql`${t.markStatus} in ('pending', 'scored', 'absent', 'exempt')`,
    ),
    check(
      "marks_scored_has_value_check",
      sql`${t.markStatus} <> 'scored' or ${t.marksObtained} is not null`,
    ),
    check(
      "marks_non_negative_check",
      sql`${t.marksObtained} is null or ${t.marksObtained} >= 0`,
    ),
    check(
      "marks_approval_check",
      sql`${t.approvalStatus} in ('not_required', 'pending', 'approved', 'rejected')`,
    ),
  ],
);

export const markRevisions = pgTable(
  "mark_revisions",
  {
    id: pk(),
    markId: uuid("mark_id")
      .notNull()
      .references(() => marks.id, { onDelete: "restrict" }),
    changeType: text("change_type").notNull(),
    oldStatus: text("old_status"),
    newStatus: text("new_status"),
    oldMarks: numeric("old_marks", { precision: 6, scale: 2 }),
    newMarks: numeric("new_marks", { precision: 6, scale: 2 }),
    reason: text("reason"),
    changedBy: uuid("changed_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...createdOnly,
  },
  (t) => [
    index("mark_revisions_mark_created_idx").on(t.markId, t.createdAt.desc()),
    check(
      "mark_revisions_type_check",
      sql`${t.changeType} in ('entry', 'edit', 'post_publish_correction')`,
    ),
  ],
);

export const examResults = pgTable(
  "exam_results",
  {
    id: pk(),
    examClassId: uuid("exam_class_id")
      .notNull()
      .references(() => examClasses.id, { onDelete: "restrict" }),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "restrict" }),
    totalMarks: numeric("total_marks", { precision: 8, scale: 2 }).notNull(),
    totalFullMarks: numeric("total_full_marks", { precision: 8, scale: 2 }).notNull(),
    percentage: numeric("percentage", { precision: 5, scale: 2 }).notNull(),
    gpa: numeric("gpa", { precision: 3, scale: 2 }),
    gradeLabel: text("grade_label"),
    resultStatus: text("result_status").notNull(),
    failedSubjectCount: integer("failed_subject_count").notNull().default(0),
    positionInClass: integer("position_in_class"),
    positionInSection: integer("position_in_section"),
    calcVersion: integer("calc_version").notNull().default(1),
    calculatedAt: tstz("calculated_at").notNull().defaultNow(),
    isPublished: boolean("is_published").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    unique("exam_results_class_enrollment_unique").on(t.examClassId, t.enrollmentId),
    index("exam_results_class_position_idx").on(t.examClassId, t.positionInClass),
    index("exam_results_enrollment_idx").on(t.enrollmentId),
    check(
      "exam_results_status_check",
      sql`${t.resultStatus} in ('pass', 'fail', 'incomplete', 'withheld')`,
    ),
  ],
);


export const examResultSubjects = pgTable(
  "exam_result_subjects",
  {
    id: pk(),
    examResultId: uuid("exam_result_id")
      .notNull()
      .references(() => examResults.id, { onDelete: "restrict" }),
    examSubjectId: uuid("exam_subject_id")
      .notNull()
      .references(() => examSubjects.id, { onDelete: "restrict" }),
    markStatus: text("mark_status").notNull(),
    marksObtained: numeric("marks_obtained", { precision: 6, scale: 2 }),
    fullMarks: numeric("full_marks", { precision: 6, scale: 2 }).notNull(),
    gradeLabel: text("grade_label"),
    gradePoint: numeric("grade_point", { precision: 3, scale: 2 }),
    isPass: boolean("is_pass"),
    ...timestamps,
  },
  (t) => [
    unique("exam_result_subjects_unique").on(t.examResultId, t.examSubjectId),
  ],
);

export const resultCorrections = pgTable(
  "result_corrections",
  {
    id: pk(),
    examResultId: uuid("exam_result_id")
      .notNull()
      .references(() => examResults.id, { onDelete: "restrict" }),
    reason: text("reason").notNull(),
    beforeSnapshot: jsonb("before_snapshot").$type<Record<string, unknown>>(),
    afterSnapshot: jsonb("after_snapshot").$type<Record<string, unknown>>(),
    requestedBy: uuid("requested_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...createdOnly,
  },
  (t) => [index("result_corrections_result_idx").on(t.examResultId)],
);

export const reportCardRemarks = pgTable(
  "report_card_remarks",
  {
    id: pk(),
    examClassId: uuid("exam_class_id")
      .notNull()
      .references(() => examClasses.id, { onDelete: "restrict" }),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "restrict" }),
    classTeacherRemark: text("class_teacher_remark"),
    adminRemark: text("admin_remark"),
    conductGrade: text("conduct_grade"),
    daysPresent: integer("days_present"),
    daysTotal: integer("days_total"),
    ...timestamps,
  },
  (t) => [
    unique("report_card_remarks_unique").on(t.examClassId, t.enrollmentId),
  ],
);


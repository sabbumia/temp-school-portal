import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  jsonb,
  numeric,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { citext, createdOnly, pk, softDelete, timestamps, tstz } from "./_helpers";
import { users } from "./a-identity";
import { uploadedFiles } from "./h-files";

/* ------------------------------------------------------------------ */
/* Group B: people (students, guardians via families, teachers)        */
/* ------------------------------------------------------------------ */

export const families = pgTable(
  "families",
  {
    id: pk(),
    fatherName: text("father_name"),
    fatherOccupation: text("father_occupation"),
    motherName: text("mother_name"),
    motherOccupation: text("mother_occupation"),
    guardianName: text("guardian_name"),
    guardianRelationship: text("guardian_relationship"),
    guardianPhone: text("guardian_phone").notNull(),
    guardianAltPhone: text("guardian_alt_phone"),
    guardianOccupation: text("guardian_occupation"),
    guardianAddress: text("guardian_address"),
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactPhone: text("emergency_contact_phone").notNull(),
    emergencyContactRelation: text("emergency_contact_relation"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    index("families_guardian_phone_idx").on(t.guardianPhone),
    check(
      "families_one_guardian_check",
      sql`${t.fatherName} is not null or ${t.motherName} is not null or ${t.guardianName} is not null`,
    ),
  ],
);

export const students = pgTable(
  "students",
  {
    id: pk(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "restrict" }),
    studentCode: text("student_code").notNull(),
    admissionNo: text("admission_no").notNull(),
    fullName: text("full_name").notNull(),
    fullNameBn: text("full_name_bn"),
    gender: text("gender").notNull(),
    dateOfBirth: date("date_of_birth", { mode: "string" }).notNull(),
    birthRegistrationNo: text("birth_registration_no"),
    bloodGroup: text("blood_group"),
    religion: text("religion"),
    nationality: text("nationality").default("Bangladeshi"),
    photoFileId: uuid("photo_file_id").references(() => uploadedFiles.id, {
      onDelete: "restrict",
    }),
    presentAddress: text("present_address"),
    permanentAddress: text("permanent_address"),
    phone: text("phone"),
    previousSchoolName: text("previous_school_name"),
    previousClass: text("previous_class"),
    previousSchoolTcNo: text("previous_school_tc_no"),
    previousSchoolNotes: text("previous_school_notes"),
    admissionDate: date("admission_date", { mode: "string" }).notNull(),
    status: text("status").notNull().default("active"),
    statusChangedOn: date("status_changed_on", { mode: "string" }),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "restrict" }),
    guardianAccessAcknowledgedAt: tstz("guardian_access_acknowledged_at"),
    internalNotes: text("internal_notes"),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...softDelete,
    ...timestamps,
  },
  (t) => [
    uniqueIndex("students_user_unique")
      .on(t.userId)
      .where(sql`${t.userId} is not null`),
    uniqueIndex("students_code_unique").on(t.studentCode),
    uniqueIndex("students_admission_no_unique").on(t.admissionNo),
    uniqueIndex("students_birth_reg_unique")
      .on(t.birthRegistrationNo)
      .where(sql`${t.birthRegistrationNo} is not null and ${t.deletedAt} is null`),
    uniqueIndex("students_family_name_dob_unique")
      .on(t.familyId, sql`lower(${t.fullName})`, t.dateOfBirth)
      .where(sql`${t.deletedAt} is null`),
    index("students_full_name_trgm_idx").using("gin", t.fullName.op("gin_trgm_ops")),
    index("students_status_idx").on(t.status),
    index("students_family_idx").on(t.familyId),
    check("students_gender_check", sql`${t.gender} in ('male', 'female', 'other')`),
    check(
      "students_status_check",
      sql`${t.status} in ('active', 'inactive', 'graduated', 'transferred')`,
    ),
  ],
);

export const studentHistory = pgTable(
  "student_history",
  {
    id: pk(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    eventType: text("event_type").notNull(),
    eventDate: date("event_date", { mode: "string" }).notNull(),
    sessionId: uuid("session_id"),
    fromSectionId: uuid("from_section_id"),
    toSectionId: uuid("to_section_id"),
    details: jsonb("details").$type<Record<string, unknown>>(),
    recordedBy: uuid("recorded_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...createdOnly,
  },
  (t) => [
    index("student_history_student_date_idx").on(t.studentId, t.eventDate.desc()),
    check(
      "student_history_event_check",
      sql`${t.eventType} in ('admission', 'section_change', 'promotion', 'repeat', 'status_change', 'transfer_out', 'graduation', 'readmission')`,
    ),
  ],
);

export const teachers = pgTable(
  "teachers",
  {
    id: pk(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "restrict" }),
    employeeId: text("employee_id").notNull(),
    fullName: text("full_name").notNull(),
    fullNameBn: text("full_name_bn"),
    gender: text("gender").notNull(),
    dateOfBirth: date("date_of_birth", { mode: "string" }),
    phone: text("phone"),
    email: citext("email"),
    address: text("address"),
    nationalIdNo: text("national_id_no"),
    qualification: text("qualification"),
    designation: text("designation"),
    joiningDate: date("joining_date", { mode: "string" }),
    employmentStatus: text("employment_status").notNull().default("active"),
    leavingDate: date("leaving_date", { mode: "string" }),
    photoFileId: uuid("photo_file_id").references(() => uploadedFiles.id, {
      onDelete: "restrict",
    }),
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactPhone: text("emergency_contact_phone"),
    /** Addition to the blueprint: show this teacher on the public website. */
    isPublic: boolean("is_public").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...softDelete,
    ...timestamps,
  },
  (t) => [
    uniqueIndex("teachers_user_unique")
      .on(t.userId)
      .where(sql`${t.userId} is not null`),
    uniqueIndex("teachers_employee_id_unique").on(t.employeeId),
    uniqueIndex("teachers_national_id_unique")
      .on(t.nationalIdNo)
      .where(sql`${t.nationalIdNo} is not null and ${t.deletedAt} is null`),
    index("teachers_employment_status_idx").on(t.employmentStatus),
    index("teachers_full_name_trgm_idx").using("gin", t.fullName.op("gin_trgm_ops")),
    check("teachers_gender_check", sql`${t.gender} in ('male', 'female', 'other')`),
    check(
      "teachers_employment_status_check",
      sql`${t.employmentStatus} in ('active', 'on_leave', 'resigned', 'terminated', 'retired')`,
    ),
  ],
);

export const teacherSalaries = pgTable(
  "teacher_salaries",
  {
    id: pk(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    basicAmount: numeric("basic_amount", { precision: 12, scale: 2 }).notNull(),
    allowances: numeric("allowances", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    deductions: numeric("deductions", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    notes: text("notes"),
    recordedBy: uuid("recorded_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("teacher_salaries_teacher_from_unique").on(
      t.teacherId,
      t.effectiveFrom,
    ),
    check(
      "teacher_salaries_amounts_check",
      sql`${t.basicAmount} >= 0 and ${t.allowances} >= 0 and ${t.deductions} >= 0`,
    ),
  ],
);


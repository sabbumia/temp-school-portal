import { z } from "zod";

/**
 * Typed settings registry definitions (blueprint 6.10). No database or server-only
 * imports here, so tests and client code can load it. Every key has a Zod schema and
 * a default, so a missing or corrupt row can never crash a page. Keys marked
 * `editable: false` are fixed in code and shown read-only.
 */

const weekdays = z.array(z.number().int().min(1).max(7)).max(7);

export const SETTING_DEFS = {
  "attendance.edit_window_days": {
    schema: z.number().int().min(0).max(30),
    default: 2,
    label: "Attendance edit window (days)",
    help: "How long after marking a teacher may still edit attendance. Admin can always correct with a reason.",
    group: "Attendance",
    editable: true,
  },
  "attendance.subject_wise_enabled": {
    schema: z.boolean(),
    default: false,
    label: "Let subject teachers mark attendance",
    help: "Off: only the class teacher marks. On: any teacher assigned to the section can.",
    group: "Attendance",
    editable: true,
  },
  "school.weekly_holidays": {
    schema: weekdays,
    default: [5],
    label: "Weekly holidays",
    help: "ISO weekdays: 1 Monday to 7 Sunday. Friday is 5.",
    group: "School",
    editable: true,
  },
  "school.timezone": {
    schema: z.string().min(1).max(60),
    default: "Asia/Dhaka",
    label: "Time zone",
    help: "Used for today's date, attendance and reports.",
    group: "School",
    editable: false,
  },
  "fees.show_to_students": {
    schema: z.boolean(),
    default: false,
    label: "Students can see their own fees",
    help: "Read-only fee status on the student dashboard.",
    group: "Fees",
    editable: true,
  },
  "features.salary_enabled": {
    schema: z.boolean(),
    default: false,
    label: "Teacher salary records",
    help: "Admin-only module. Off by default.",
    group: "Modules",
    editable: true,
  },
  "features.expenses_enabled": {
    schema: z.boolean(),
    default: true,
    label: "Expense log",
    help: "Records school expenses next to fee income.",
    group: "Modules",
    editable: true,
  },
  "marks.approval_required": {
    schema: z.boolean(),
    default: false,
    label: "Marks need Admin approval",
    help: "When on, teachers submit marks and Admin approves them before results.",
    group: "Exams",
    editable: true,
  },
  "receipt.prefix": {
    schema: z.string().regex(/^[A-Za-z0-9-]{1,8}$/),
    default: "RC",
    label: "Receipt number prefix",
    help: "Up to 8 letters or digits. Existing receipts keep their numbers.",
    group: "Numbering",
    editable: true,
  },
  "student.code_prefix": {
    schema: z.string().regex(/^[A-Za-z0-9-]{1,8}$/),
    default: "STD",
    label: "Student code prefix",
    help: "Applies to newly admitted students only.",
    group: "Numbering",
    editable: true,
  },
  "teacher.id_prefix": {
    schema: z.string().regex(/^[A-Za-z0-9-]{1,8}$/),
    default: "EMP",
    label: "Employee ID prefix",
    help: "Applies to newly added teachers only.",
    group: "Numbering",
    editable: true,
  },
  "auth.staff_min_password": {
    schema: z.number().int(),
    default: 12,
    label: "Staff minimum password length",
    help: "Fixed by the security policy.",
    group: "Security",
    editable: false,
  },
  "auth.student_min_password": {
    schema: z.number().int(),
    default: 8,
    label: "Student minimum password length",
    help: "Fixed by the security policy.",
    group: "Security",
    editable: false,
  },
  "upload.max_bytes": {
    schema: z.number().int(),
    default: 4 * 1024 * 1024,
    label: "Maximum upload size (bytes)",
    help: "Fixed at 4 MB to fit the serverless request limit.",
    group: "Security",
    editable: false,
  },
} as const;

export type SettingKey = keyof typeof SETTING_DEFS;
export type SettingValue<K extends SettingKey> = z.output<(typeof SETTING_DEFS)[K]["schema"]>;

export const SETTING_KEYS = Object.keys(SETTING_DEFS) as SettingKey[];

export function isSettingKey(value: string): value is SettingKey {
  // Own properties only: `in` would also accept "__proto__", "constructor", "toString"...
  return Object.hasOwn(SETTING_DEFS, value);
}

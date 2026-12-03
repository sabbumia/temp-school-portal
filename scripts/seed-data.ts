import type { RoleKey } from "../src/lib/permissions";

export const ROLES: { key: RoleKey; name: string; description: string }[] = [
  { key: "admin", name: "Admin", description: "Principal and head teacher: full access" },
  { key: "teacher", name: "Teacher", description: "Scoped to assigned sections and subjects" },
  { key: "student", name: "Student", description: "Own records only" },
];

export const CLASS_NAMES = [
  ["Play Group", "PG"],
  ["Nursery", "NUR"],
  ["KG", "KG"],
  ["Class 1", "C1"],
  ["Class 2", "C2"],
  ["Class 3", "C3"],
  ["Class 4", "C4"],
  ["Class 5", "C5"],
  ["Class 6", "C6"],
  ["Class 7", "C7"],
  ["Class 8", "C8"],
] as const;

// Upper bounds end in .99 so there are no gaps between bands (for example 79.5).
export const GRADE_BANDS = [
  { label: "A+", min: "80.00", max: "100.00", point: "5.00", fail: false },
  { label: "A", min: "70.00", max: "79.99", point: "4.00", fail: false },
  { label: "A-", min: "60.00", max: "69.99", point: "3.50", fail: false },
  { label: "B", min: "50.00", max: "59.99", point: "3.00", fail: false },
  { label: "C", min: "40.00", max: "49.99", point: "2.00", fail: false },
  { label: "D", min: "33.00", max: "39.99", point: "1.00", fail: false },
  { label: "F", min: "0.00", max: "32.99", point: "0.00", fail: true },
];

export const PAYMENT_METHODS = [
  { key: "cash", name: "Cash", requiresReference: false },
  { key: "bkash", name: "bKash", requiresReference: true },
  { key: "nagad", name: "Nagad", requiresReference: true },
  { key: "bank", name: "Bank", requiresReference: true },
];

export const FEE_HEADS = [
  { code: "ADMISSION", name: "Admission Fee", frequency: "one_time" },
  { code: "TUITION", name: "Tuition Fee", frequency: "monthly" },
  { code: "EXAM", name: "Exam Fee", frequency: "termly" },
  { code: "SESSION", name: "Session Fee", frequency: "annual" },
  { code: "TRANSPORT", name: "Transport Fee", frequency: "monthly" },
  { code: "LATE", name: "Late Fee", frequency: "ad_hoc" },
] as const;

export const SETTINGS: [string, unknown, string][] = [
  ["attendance.edit_window_days", 2, "Days a teacher may edit attendance after marking"],
  ["attendance.subject_wise_enabled", false, "Allow subject teachers to mark attendance"],
  ["school.weekly_holidays", [5], "ISO weekdays that are holidays (5 = Friday)"],
  ["school.timezone", "Asia/Dhaka", "Display timezone"],
  ["fees.show_to_students", false, "Students can see their own fee status"],
  ["features.salary_enabled", false, "Teacher salary records module"],
  ["features.expenses_enabled", true, "Expense log module"],
  ["marks.approval_required", false, "Marks need Admin approval before results"],
  ["receipt.prefix", "RC", "Receipt number prefix"],
  ["student.code_prefix", "STD", "Student code prefix"],
  ["teacher.id_prefix", "EMP", "Employee ID prefix"],
  ["auth.staff_min_password", 12, "Minimum password length for staff"],
  ["auth.student_min_password", 8, "Minimum password length for students"],
  ["upload.max_bytes", 4194304, "Maximum upload size in bytes"],
];

export const BELLS: [string, "lesson" | "break", string, string][] = [
  ["Period 1", "lesson", "09:00", "09:40"],
  ["Period 2", "lesson", "09:40", "10:20"],
  ["Period 3", "lesson", "10:20", "11:00"],
  ["Break", "break", "11:00", "11:20"],
  ["Period 4", "lesson", "11:20", "12:00"],
  ["Period 5", "lesson", "12:00", "12:40"],
  ["Period 6", "lesson", "12:40", "13:20"],
];

/**
 * Permission catalogue: the single source of truth (blueprint section 4.2).
 * The seed script writes it to the `permissions` and `role_permissions` tables,
 * and a test fails if code uses a key that is not listed here.
 *
 * Admin implicitly holds every permission (wildcard), so no admin rows are seeded.
 * `teacher` / `student` flag the DEFAULT grant for that role. Teacher "optional"
 * permissions are false here; Admin can switch them on per user (user_permissions).
 */

export type Scope = "all" | "assigned" | "own";

export interface PermissionDef {
  key: string;
  module: string;
  description: string;
  teacher: boolean;
  student: boolean;
}

const p = (
  key: string,
  description: string,
  teacher = false,
  student = false,
): PermissionDef => ({
  key,
  module: key.split(".")[0],
  description,
  teacher,
  student,
});

export const PERMISSIONS = [
  p("dashboard.view", "View the dashboard", true, true),

  p("students.view", "View students", true, true),
  p("students.create", "Admit students"),
  p("students.update", "Edit student records (teacher: assigned, optional)"),
  p("students.delete", "Archive students"),
  p("students.promote", "Promote, repeat or graduate students"),
  p("students.transfer", "Transfer students out or change section"),
  p("students.print", "Print student profile and ID card", false, true),

  p("teachers.view", "View teachers", true),
  p("teachers.create", "Add teachers"),
  p("teachers.update", "Edit teachers"),
  p("teachers.delete", "Archive teachers"),
  p("teachers.salary.view", "View and manage teacher salary records"),

  p("academic.sessions.manage", "Manage academic sessions and the calendar"),
  p("classes.manage", "Manage classes"),
  p("sections.manage", "Manage sections"),
  p("subjects.manage", "Manage subjects and class subjects"),
  p("assignments.manage", "Assign teachers to sections and subjects"),

  p("attendance.view", "View attendance", true, true),
  p("attendance.mark", "Mark student attendance", true),
  p("attendance.edit", "Edit attendance inside the edit window", true),
  p("attendance.correct", "Correct locked attendance with a reason"),
  p("teacher_attendance.manage", "Mark staff attendance"),
  p("leave.request", "Request leave", true),
  p("leave.approve", "Approve or reject leave"),

  p("exams.manage", "Create and schedule exams, change exam status"),
  p("marks.view", "View marks", true, true),
  p("marks.enter", "Enter marks", true),
  p("marks.update", "Update marks before they are locked", true),
  p("marks.approve", "Approve marks where approval is enabled"),
  p("results.calculate", "Calculate results"),
  p("results.publish", "Publish results"),
  p("results.unpublish", "Unpublish results"),
  p("results.correct", "Correct published results"),
  p("reportcards.view", "View report cards", true, true),
  p("grading.manage", "Manage grading scales"),

  p("fees.structure.manage", "Manage fee heads and fee structures"),
  p("fees.discount.manage", "Manage discounts and scholarships"),
  p("fees.collect", "Collect payments and generate dues"),
  p("fees.view", "View fees", false, true),
  p("payments.correct", "Void or reverse payments"),
  p("expenses.manage", "Manage expenses"),

  p("notices.view", "View notices", true, true),
  p("notices.manage", "Create and manage notices (teacher: own class, optional)"),
  p("timetable.view", "View timetable", true, true),
  p("timetable.manage", "Manage timetable"),

  p("documents.view", "View documents", true, true),
  p("documents.upload", "Upload documents (teacher: own profile, optional)"),
  p("documents.delete", "Delete documents (teacher: own profile, optional)"),

  p("reports.view", "View reports", true),
  p("reports.export", "Export reports (teacher: assigned, optional)"),

  p("profile.view", "View own profile", true, true),
  p("profile.update_limited", "Update phone and password", true, true),

  p("users.manage", "Create users, suspend, reset passwords"),
  p("permissions.manage", "Manage role defaults and per-user overrides"),
  p("settings.manage", "Manage settings and school profile"),
  p("audit.view", "View the audit log"),
  p("files.manage", "Manage uploaded files and the orphan report"),
] as const satisfies readonly PermissionDef[];

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export const PERMISSION_KEYS: readonly PermissionKey[] = PERMISSIONS.map(
  (x) => x.key,
);

/** Student-role grants are limited to read permissions (blueprint 8.2 guardrails). */
export const STUDENT_GRANTABLE: readonly PermissionKey[] = [
  "dashboard.view",
  "students.view",
  "students.print",
  "attendance.view",
  "marks.view",
  "reportcards.view",
  "fees.view",
  "notices.view",
  "timetable.view",
  "documents.view",
  "profile.view",
  "profile.update_limited",
];

/**
 * Permissions that can never be given to a teacher, by default or by override.
 * They would let a teacher escalate their own access, read the audit trail,
 * see colleagues' pay or manage every file. Only an Admin holds them.
 */
export const TEACHER_FORBIDDEN: readonly PermissionKey[] = [
  "users.manage",
  "permissions.manage",
  "settings.manage",
  "audit.view",
  "files.manage",
  "teachers.salary.view",
  "teachers.create",
  "teachers.delete",
  "academic.sessions.manage",
  "grading.manage",
  "payments.correct",
];

export const ROLE_KEYS = ["admin", "teacher", "student"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export function defaultPermissionsFor(role: RoleKey): PermissionKey[] {
  if (role === "admin") return [...PERMISSION_KEYS];
  return PERMISSIONS.filter((x) => x[role]).map((x) => x.key);
}

/**
 * Baseline permissions every signed-in teacher and student keeps. Without them
 * a user could not open their own dashboard or change their own password and
 * would be stuck on the "not allowed" page. They cannot be denied or removed.
 */
export const ALWAYS_ON: readonly PermissionKey[] = [
  "dashboard.view",
  "profile.view",
  "profile.update_limited",
];

/** Permissions an Admin may assign to a role or user, per target role (blueprint 8.2 guardrails). */
export function isGrantableTo(role: RoleKey, key: PermissionKey): boolean {
  if (role === "admin") return true;
  if (role === "student") return STUDENT_GRANTABLE.includes(key);
  return !TEACHER_FORBIDDEN.includes(key);
}

export function isPermissionKey(value: string): value is PermissionKey {
  return (PERMISSION_KEYS as readonly string[]).includes(value);
}

export const AUDIT_MODULES = [
  "auth",
  "users",
  "permissions",
  "settings",
  "students",
  "teachers",
  "academics",
  "attendance",
  "exams",
  "fees",
  "notices",
  "timetable",
  "files",
  "reports",
  "system",
] as const;

export const AUDIT_ROLES = ["admin", "teacher", "student", "system"] as const;

export const AUDIT_FILTERS = {
  module: AUDIT_MODULES,
  role: AUDIT_ROLES,
} as const;

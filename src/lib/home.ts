import type { RoleKey } from "@/lib/permissions";

/** Where each role lands after sign-in (blueprint 7.3). `/dashboard` redirects here. */
export const ROLE_HOME: Record<RoleKey, string> = {
  admin: "/admin",
  teacher: "/teacher",
  student: "/student",
};

export const ROLE_LABEL: Record<RoleKey, string> = {
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student",
};

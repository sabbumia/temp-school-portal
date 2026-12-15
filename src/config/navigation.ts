import type { PermissionKey, RoleKey } from "@/lib/permissions";

/**
 * Role-specific menus (blueprint 10.3). The server filters every item by the
 * user's effective permissions before rendering, so a hidden item is also an
 * item the user could not use. Hiding is a convenience only: each page and
 * action re-checks on the server.
 *
 * Only pages that exist are listed. Each later phase adds its rows here.
 */

export type NavIcon =
  | "dashboard"
  | "users"
  | "shield"
  | "settings"
  | "scroll"
  | "user"
  | "key"
  | "students"
  | "teachers"
  | "profile"
  | "session"
  | "classes"
  | "sections"
  | "subjects"
  | "links"
  | "assignments"
  | "rollover"
  | "attendance"
  | "teacherAttendance"
  | "leave"
  | "events"
  | "exams"
  | "fees"
  | "collect"
  | "notices"
  | "timetable"
  | "reports"
  | "documents"
  | "school"
  | "expenses"
  | "results";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIcon;
  /** Item is shown only when the user holds this permission. */
  permission?: PermissionKey;
  /** Highlight only on an exact path match (for the dashboard link). */
  exact?: boolean;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export const NAVIGATION: Record<RoleKey, NavSection[]> = {
  admin: [
    { items: [{ label: "Dashboard", href: "/admin", icon: "dashboard", permission: "dashboard.view", exact: true }] },
    {
      title: "People",
      items: [
        { label: "Students", href: "/admin/students", icon: "students", permission: "students.view" },
        { label: "Teachers", href: "/admin/teachers", icon: "teachers", permission: "teachers.view" },
      ],
    },
    {
      title: "Academic",
      items: [
        { label: "Sessions", href: "/admin/sessions", icon: "session", permission: "academic.sessions.manage" },
        { label: "Classes", href: "/admin/classes", icon: "classes", permission: "classes.manage" },
        { label: "Sections", href: "/admin/sections", icon: "sections", permission: "sections.manage" },
        { label: "Subjects", href: "/admin/subjects", icon: "subjects", permission: "subjects.manage" },
        { label: "Class subjects", href: "/admin/class-subjects", icon: "links", permission: "subjects.manage" },
        { label: "Assignments", href: "/admin/assignments", icon: "assignments", permission: "assignments.manage" },
        { label: "Rollover", href: "/admin/rollover", icon: "rollover", permission: "students.promote" },
      ],
    },
    {
      title: "Attendance",
      items: [
        { label: "Student attendance", href: "/admin/attendance", icon: "attendance", permission: "attendance.view" },
        { label: "Teacher attendance", href: "/admin/teacher-attendance", icon: "teacherAttendance", permission: "teacher_attendance.manage" },
        { label: "Leave requests", href: "/admin/leave", icon: "leave", permission: "leave.approve" },
        { label: "Events", href: "/admin/events", icon: "events", permission: "academic.sessions.manage" },
      ],
    },
    {
      title: "Exams",
      items: [
        { label: "Exams", href: "/admin/exams", icon: "exams", permission: "exams.manage" },
        { label: "Results", href: "/admin/results", icon: "results", permission: "exams.manage" },
      ],
    },
    {
      title: "Fees",
      items: [
        { label: "Fee management", href: "/admin/fees", icon: "fees", permission: "fees.structure.manage" },
        { label: "Collect payment", href: "/admin/fees/collect", icon: "collect", permission: "fees.collect" },
      ],
    },
    {
      title: "Communication",
      items: [
        { label: "Notices", href: "/admin/notices", icon: "notices", permission: "notices.manage" },
        { label: "Timetable", href: "/admin/timetable", icon: "timetable", permission: "timetable.manage" },
      ],
    },
    {
      title: "Reports & Docs",
      items: [
        { label: "Reports", href: "/admin/reports", icon: "reports", permission: "reports.view" },
        { label: "Documents", href: "/admin/documents", icon: "documents", permission: "documents.view" },
      ],
    },
    {
      title: "Administration",
      items: [
        { label: "Users", href: "/admin/users", icon: "users", permission: "users.manage" },
        { label: "Permissions", href: "/admin/permissions", icon: "shield", permission: "permissions.manage" },
        { label: "Settings", href: "/admin/settings", icon: "settings", permission: "settings.manage" },
        { label: "School profile", href: "/admin/school-profile", icon: "school", permission: "settings.manage" },
        { label: "Expenses", href: "/admin/expenses", icon: "expenses", permission: "expenses.manage" },
        { label: "Audit log", href: "/admin/audit", icon: "scroll", permission: "audit.view" },
      ],
    },
  ],
  teacher: [
    { items: [{ label: "Dashboard", href: "/teacher", icon: "dashboard", permission: "dashboard.view", exact: true }] },
    {
      title: "My school",
      items: [
        { label: "My students", href: "/teacher/students", icon: "students", permission: "students.view" },
        { label: "Mark attendance", href: "/teacher/attendance", icon: "attendance", permission: "attendance.mark" },
        { label: "Enter marks", href: "/teacher/marks", icon: "exams", permission: "marks.enter" },
        { label: "Section results", href: "/teacher/results", icon: "results", permission: "marks.view" },
        { label: "Leave requests", href: "/teacher/leave", icon: "leave", permission: "leave.request" },
        { label: "My timetable", href: "/teacher/timetable", icon: "timetable", permission: "timetable.view" },
        { label: "My profile", href: "/teacher/profile", icon: "profile", permission: "teachers.view" },
      ],
    },
  ],
  student: [
    { items: [{ label: "Dashboard", href: "/student", icon: "dashboard", permission: "dashboard.view", exact: true }] },
    {
      title: "My school",
      items: [
        { label: "My profile", href: "/student/profile", icon: "profile", permission: "students.view" },
        { label: "My fees", href: "/student/fees", icon: "fees", permission: "fees.view" },
        { label: "My results", href: "/student/results", icon: "results", permission: "marks.view" },
        { label: "My timetable", href: "/student/timetable", icon: "timetable", permission: "timetable.view" },
      ],
    },
  ],
};

/** Links every role gets in the profile menu, regardless of permissions. */
export const ACCOUNT_LINKS: NavItem[] = [
  { label: "My account", href: "/account", icon: "user" },
];

export function filterNavigation(
  role: RoleKey,
  has: (permission: PermissionKey) => boolean,
): NavSection[] {
  return NAVIGATION[role]
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.permission || has(item.permission)),
    }))
    .filter((section) => section.items.length > 0);
}

/** Longest matching nav item for a path: used for the page title and active state. */
export function findActiveItem(sections: NavSection[], pathname: string): NavItem | null {
  let best: NavItem | null = null;
  for (const item of sections.flatMap((s) => s.items)) {
    const match = item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (match && (!best || item.href.length > best.href.length)) best = item;
  }
  return best;
}

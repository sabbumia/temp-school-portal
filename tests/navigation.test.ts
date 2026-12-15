import { describe, expect, it } from "vitest";
import { NAVIGATION, filterNavigation, findActiveItem } from "@/config/navigation";
import { defaultPermissionsFor, type PermissionKey, type RoleKey } from "@/lib/permissions";
import { ROLE_HOME } from "@/lib/home";

const hrefs = (role: RoleKey, has: (k: PermissionKey) => boolean) =>
  filterNavigation(role, has).flatMap((s) => s.items.map((i) => i.href));

const holds = (role: RoleKey) => {
  const set = new Set(defaultPermissionsFor(role));
  return (k: PermissionKey) => set.has(k);
};

describe("navigation by role and permission", () => {
  it("each role only ever sees links under its own area", () => {
    for (const role of ["admin", "teacher", "student"] as const) {
      const all = NAVIGATION[role].flatMap((s) => s.items.map((i) => i.href));
      for (const href of all) expect(href.startsWith(ROLE_HOME[role]), `${role}: ${href}`).toBe(true);
    }
  });

  it("admin sees the administration pages", () => {
    const list = hrefs("admin", holds("admin"));
    for (const href of [
      "/admin",
      "/admin/students",
      "/admin/teachers",
      "/admin/users",
      "/admin/permissions",
      "/admin/settings",
      "/admin/audit",
    ]) {
      expect(list).toContain(href);
    }
  });

  it("teachers see their dashboard, their students and their own profile", () => {
    expect(hrefs("teacher", holds("teacher"))).toEqual(["/teacher", "/teacher/students", "/teacher/attendance", "/teacher/marks", "/teacher/results", "/teacher/leave", "/teacher/timetable", "/teacher/profile"]);
  });

  it("students see their dashboard and their own profile, nothing about other people", () => {
    expect(hrefs("student", holds("student"))).toEqual(["/student", "/student/profile", "/student/fees", "/student/results", "/student/timetable"]);
  });

  it("People links need the matching view permission", () => {
    expect(hrefs("admin", (k) => k !== "teachers.view")).not.toContain("/admin/teachers");
    expect(hrefs("teacher", (k) => k !== "students.view")).not.toContain("/teacher/students");
  });

  it("an item disappears when its permission is missing", () => {
    const withoutAudit = (k: PermissionKey) => k !== "audit.view";
    const list = hrefs("admin", withoutAudit);
    expect(list).not.toContain("/admin/audit");
    expect(list).toContain("/admin/users");
  });

  it("with no permissions at all the menu is empty (missing permission means deny)", () => {
    expect(hrefs("admin", () => false)).toEqual([]);
  });

  it("empty sections are dropped, not rendered as bare headings", () => {
    const sections = filterNavigation("admin", (k) => k === "dashboard.view");
    expect(sections).toHaveLength(1);
    expect(sections[0].title).toBeUndefined();
  });

  it("the most specific item is active, and the dashboard link is exact-only", () => {
    const sections = filterNavigation("admin", holds("admin"));
    expect(findActiveItem(sections, "/admin")?.href).toBe("/admin");
    expect(findActiveItem(sections, "/admin/users")?.href).toBe("/admin/users");
    expect(findActiveItem(sections, "/admin/users/abc")?.href).toBe("/admin/users");
    expect(findActiveItem(sections, "/elsewhere")).toBeNull();
  });
});

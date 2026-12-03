import { describe, expect, it } from "vitest";
import {
  ALWAYS_ON,
  PERMISSIONS,
  STUDENT_GRANTABLE,
  TEACHER_FORBIDDEN,
  defaultPermissionsFor,
  isGrantableTo,
  type PermissionKey,
} from "@/lib/permissions";

/**
 * The matrix below is typed out from blueprint section 4.2 on purpose, NOT read
 * from the catalogue, so the test fails if the catalogue drifts from the spec.
 */

const TEACHER_DEFAULT: PermissionKey[] = [
  "dashboard.view",
  "students.view",
  "teachers.view",
  "attendance.view",
  "attendance.mark",
  "attendance.edit",
  "leave.request",
  "marks.view",
  "marks.enter",
  "marks.update",
  "reportcards.view",
  "notices.view",
  "timetable.view",
  "documents.view",
  "reports.view",
  "profile.view",
  "profile.update_limited",
];

/** "Optional" in the blueprint: off by default, Admin can switch on per teacher. */
const TEACHER_OPTIONAL: PermissionKey[] = [
  "students.update",
  "students.print",
  "notices.manage",
  "documents.upload",
  "documents.delete",
  "reports.export",
];

const STUDENT_DEFAULT: PermissionKey[] = [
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

const sorted = (list: readonly string[]) => [...list].sort();

describe("blueprint 4.2 permission matrix", () => {
  it("teacher defaults match the blueprint exactly", () => {
    expect(sorted(defaultPermissionsFor("teacher"))).toEqual(sorted(TEACHER_DEFAULT));
  });

  it("student defaults match the blueprint exactly", () => {
    expect(sorted(defaultPermissionsFor("student"))).toEqual(sorted(STUDENT_DEFAULT));
  });

  it("admin holds every catalogue permission", () => {
    expect(sorted(defaultPermissionsFor("admin"))).toEqual(sorted(PERMISSIONS.map((p) => p.key)));
  });

  it("optional teacher permissions are off by default but grantable", () => {
    const defaults = new Set(defaultPermissionsFor("teacher"));
    for (const key of TEACHER_OPTIONAL) {
      expect(defaults.has(key), `${key} must be off by default`).toBe(false);
      expect(isGrantableTo("teacher", key), `${key} must be grantable`).toBe(true);
    }
  });

  it("no permission is both a default and listed as optional", () => {
    const defaults = new Set<string>(TEACHER_DEFAULT);
    for (const key of TEACHER_OPTIONAL) expect(defaults.has(key)).toBe(false);
  });
});

describe("guardrails (blueprint 8.2)", () => {
  const MANAGEMENT: PermissionKey[] = [
    "users.manage",
    "permissions.manage",
    "settings.manage",
    "audit.view",
    "files.manage",
    "students.create",
    "students.delete",
    "students.promote",
    "fees.collect",
    "results.publish",
    "exams.manage",
  ];

  it("students can never be granted a management permission", () => {
    for (const key of MANAGEMENT) expect(isGrantableTo("student", key), key).toBe(false);
  });

  it("student allow-list contains only read-style permissions", () => {
    for (const key of STUDENT_GRANTABLE) {
      expect(key).not.toMatch(/\.(manage|create|delete|update|enter|mark|collect|publish|promote|transfer|approve)$/);
    }
  });

  it("teachers can never be granted privilege-escalation permissions", () => {
    for (const key of [
      "users.manage",
      "permissions.manage",
      "settings.manage",
      "audit.view",
      "files.manage",
      "teachers.salary.view",
    ] as const) {
      expect(isGrantableTo("teacher", key), key).toBe(false);
      expect(TEACHER_FORBIDDEN).toContain(key);
    }
  });

  it("admin may be given anything", () => {
    for (const p of PERMISSIONS) expect(isGrantableTo("admin", p.key)).toBe(true);
  });

  it("the always-on baseline is grantable to both roles and in both defaults", () => {
    for (const key of ALWAYS_ON) {
      expect(isGrantableTo("teacher", key)).toBe(true);
      expect(isGrantableTo("student", key)).toBe(true);
      expect(defaultPermissionsFor("teacher")).toContain(key);
      expect(defaultPermissionsFor("student")).toContain(key);
    }
  });

  it("no default grant violates the guardrails", () => {
    for (const role of ["teacher", "student"] as const) {
      for (const key of defaultPermissionsFor(role)) {
        expect(isGrantableTo(role, key), `${role} default ${key}`).toBe(true);
      }
    }
  });
});

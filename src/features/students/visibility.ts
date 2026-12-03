import type { families, students } from "@/db/schema";

/**
 * Who sees which student fields (blueprint 4.3 and 4.5). The student's own view
 * is a reduced profile: no internal notes, no birth registration number, no
 * emergency or guardian contact internals. Teachers see what they need to reach
 * a family, but no internal notes or identity numbers. Fields are REMOVED from
 * the object, not blanked, so they can never be rendered by mistake.
 */

export type ViewLevel = "admin" | "teacher" | "student";
type S = typeof students.$inferSelect;
type F = typeof families.$inferSelect;

const COMMON_HIDDEN_STUDENT: (keyof S)[] = [
  "internalNotes",
  "birthRegistrationNo",
  "previousSchoolNotes",
  "guardianAccessAcknowledgedAt",
  "createdBy",
  "deletedBy",
];

export const HIDDEN_STUDENT_FIELDS: Record<ViewLevel, readonly (keyof S)[]> = {
  admin: [],
  teacher: COMMON_HIDDEN_STUDENT,
  student: COMMON_HIDDEN_STUDENT,
};

export const HIDDEN_FAMILY_FIELDS: Record<ViewLevel, readonly (keyof F)[]> = {
  admin: [],
  teacher: ["notes"],
  student: [
    "notes",
    "emergencyContactName",
    "emergencyContactPhone",
    "emergencyContactRelation",
    "guardianPhone",
    "guardianAltPhone",
    "guardianAddress",
  ],
};

export function omitKeys<T extends object>(value: T, keys: readonly (keyof T)[]): Partial<T> {
  const copy: Partial<T> = { ...value };
  for (const k of keys) delete copy[k];
  return copy;
}

export function projectStudent(row: S, level: ViewLevel): Partial<S> {
  return omitKeys(row, HIDDEN_STUDENT_FIELDS[level]);
}

export function projectFamily(row: F, level: ViewLevel): Partial<F> {
  return omitKeys(row, HIDDEN_FAMILY_FIELDS[level]);
}

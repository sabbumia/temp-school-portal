"use server";

import { z } from "zod";
import { secureQuery } from "@/lib/secure-query";
import { sectionOptions } from "./queries";
import { studentsForPromotion, subjectOptions, teacherOptions } from "./queries2";

/**
 * Dropdown and wizard reads that Client Components fetch after mount.
 * Every export here is a public endpoint, so each one carries the permission
 * that the page using it already requires.
 */

/** Queries that take no arguments still accept `{}` so every call looks the same. */
const noInput = z.object({});

export const sectionOptionsQuery = secureQuery("academic.section_options", {
  permission: "assignments.manage",
  schema: z.object({ sessionId: z.uuid() }),
  handler: ({ sessionId }) => sectionOptions(sessionId),
});

export const subjectOptionsQuery = secureQuery("academic.subject_options", {
  permission: "subjects.manage",
  schema: noInput,
  handler: () => subjectOptions(),
});

export const teacherOptionsQuery = secureQuery("academic.teacher_options", {
  permission: "teachers.view",
  schema: noInput,
  handler: () => teacherOptions(),
});

export const studentsForPromotionQuery = secureQuery("academic.students_for_promotion", {
  permission: "students.promote",
  schema: z.object({ sessionId: z.uuid(), classId: z.uuid() }),
  handler: ({ sessionId, classId }) => studentsForPromotion(sessionId, classId),
});

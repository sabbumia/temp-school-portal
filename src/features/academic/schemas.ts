import { z } from "zod";
import { isoDate } from "@/lib/validators";

/** Shared schemas for the academic structure (blueprint Phase 4). */

export const SESSION_STATUSES = ["planned", "active", "closed"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const SUBJECT_TYPES = ["core", "optional", "co_curricular"] as const;
export type SubjectType = (typeof SUBJECT_TYPES)[number];

const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);

/* ------------------------------------------------------------------ */
/* Sessions                                                           */
/* ------------------------------------------------------------------ */

export const createSessionSchema = z
  .object({
    name: z.string().trim().min(2, "Enter a session name").max(100),
    startDate: isoDate("start date"),
    endDate: isoDate("end date"),
    isCurrent: z.boolean(),
  })
  .refine((v) => v.endDate > v.startDate, { message: "The end date must be after the start date", path: ["endDate"] });

export type CreateSessionInput = z.infer<typeof createSessionSchema>;

export const updateSessionSchema = createSessionSchema.extend({ id: z.uuid() });
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;

/* ------------------------------------------------------------------ */
/* Classes                                                            */
/* ------------------------------------------------------------------ */

export const createClassSchema = z.object({
  name: z.string().trim().min(1, "Enter a class name").max(60),
  code: z.string().trim().min(1, "Enter a short code").max(10),
  levelOrder: z.number().int().min(1, "Enter a sort order"),
  promotesToClassId: z.string().uuid().or(z.literal("")).optional(),
  isActive: z.boolean(),
});

export type CreateClassInput = z.infer<typeof createClassSchema>;

export const updateClassSchema = createClassSchema.extend({ id: z.uuid() });
export type UpdateClassInput = z.infer<typeof updateClassSchema>;

/* ------------------------------------------------------------------ */
/* Sections                                                           */
/* ------------------------------------------------------------------ */

export const createSectionSchema = z.object({
  sessionId: z.uuid("Choose a session"),
  classId: z.uuid("Choose a class"),
  name: z.string().trim().min(1, "Enter a section name").max(20),
  capacity: z.number().int().positive("Capacity must be positive").nullable().optional(),
  classTeacherId: z.string().uuid().or(z.literal("")).optional(),
  room: text(30).optional(),
});

export type CreateSectionInput = z.infer<typeof createSectionSchema>;

export const updateSectionSchema = createSectionSchema.extend({ id: z.uuid() });
export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;

/* ------------------------------------------------------------------ */
/* Subjects                                                           */
/* ------------------------------------------------------------------ */

export const createSubjectSchema = z.object({
  name: z.string().trim().min(1, "Enter a subject name").max(100),
  nameBn: text(100).optional(),
  code: z.string().trim().min(1, "Enter a short code").max(20),
  subjectType: z.enum(SUBJECT_TYPES, { message: "Choose a type" }),
  isActive: z.boolean(),
});

export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;

export const updateSubjectSchema = createSubjectSchema.extend({ id: z.uuid() });
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;

/* ------------------------------------------------------------------ */
/* Class Subjects                                                     */
/* ------------------------------------------------------------------ */

export const createClassSubjectSchema = z
  .object({
    sessionId: z.uuid("Choose a session"),
    classId: z.uuid("Choose a class"),
    subjectId: z.uuid("Choose a subject"),
    isOptional: z.boolean(),
    fullMarks: z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, "Enter a number such as 100"),
    passMarks: z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, "Enter a number such as 33"),
    countsInTotal: z.boolean(),
    sortOrder: z.number().int().min(0),
  })
  .refine((v) => Number(v.passMarks) <= Number(v.fullMarks), {
    message: "Pass marks cannot be more than full marks",
    path: ["passMarks"],
  });

export type CreateClassSubjectInput = z.infer<typeof createClassSubjectSchema>;

export const updateClassSubjectSchema = createClassSubjectSchema.extend({ id: z.uuid() });
export type UpdateClassSubjectInput = z.infer<typeof updateClassSubjectSchema>;

/* ------------------------------------------------------------------ */
/* Teacher Assignments                                                */
/* ------------------------------------------------------------------ */

export const createAssignmentSchema = z.object({
  sessionId: z.uuid("Choose a session"),
  teacherId: z.uuid("Choose a teacher"),
  sectionId: z.uuid("Choose a section"),
  subjectId: z.uuid("Choose a subject"),
});

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

export const deleteAssignmentSchema = z.object({ id: z.uuid() });

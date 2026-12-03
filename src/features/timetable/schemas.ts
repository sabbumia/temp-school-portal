import { z } from "zod";

export const PERIOD_KINDS = ["lesson", "break"] as const;
export const DAYS = [
  { value: 1, label: "Monday" }, { value: 2, label: "Tuesday" }, { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" }, { value: 5, label: "Friday" }, { value: 6, label: "Saturday" }, { value: 7, label: "Sunday" },
] as const;

export const createPeriodSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(50),
  kind: z.enum(PERIOD_KINDS, { message: "Choose lesson or break" }),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Enter a time such as 09:00"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Enter a time such as 09:40"),
  sortOrder: z.number().int().min(0),
  isActive: z.boolean(),
});

export type CreatePeriodInput = z.infer<typeof createPeriodSchema>;

export const createEntrySchema = z.object({
  sessionId: z.uuid("Choose a session"),
  sectionId: z.uuid("Choose a section"),
  dayOfWeek: z.number().int().min(1).max(7),
  periodId: z.uuid("Choose a period"),
  subjectId: z.uuid("Choose a subject"),
  teacherId: z.uuid("Choose a teacher"),
  room: z.string().max(30).optional(),
});

export type CreateEntryInput = z.infer<typeof createEntrySchema>;

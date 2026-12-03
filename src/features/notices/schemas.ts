import { z } from "zod";

export const NOTICE_TYPES = ["general", "urgent", "exam", "event", "fee", "holiday"] as const;
export const NOTICE_STATUSES = ["draft", "published", "archived"] as const;
export const AUDIENCES = ["student", "teacher"] as const;

export const createNoticeSchema = z.object({
  title: z.string().trim().min(2, "Enter a title").max(200),
  body: z.string().trim().min(5, "Enter the notice body").max(5000),
  noticeType: z.enum(NOTICE_TYPES, { message: "Choose a type" }),
  isPinned: z.boolean(),
  publishAt: z.string().optional(),
  expiresAt: z.string().optional(),
  targets: z.array(z.object({
    audience: z.enum(AUDIENCES),
    classId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    teacherId: z.string().uuid().optional(),
    studentId: z.string().uuid().optional(),
  })).min(1, "Choose at least one audience"),
});

export type CreateNoticeInput = z.infer<typeof createNoticeSchema>;

export const updateNoticeSchema = createNoticeSchema.extend({ id: z.uuid() });

export const publishNoticeSchema = z.object({ id: z.uuid() });
export const archiveNoticeSchema = z.object({ id: z.uuid() });

"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { notices, noticeTargets } from "@/db/schema";
import { createNoticeSchema, publishNoticeSchema, archiveNoticeSchema, updateNoticeSchema } from "./schemas";

function refresh() { revalidatePath("/admin/notices"); revalidatePath("/teacher"); revalidatePath("/student"); }

export const createNoticeAction = secureAction("notices.create", {
  permission: "notices.manage",
  rateLimitPerMinute: 20,
  schema: createNoticeSchema,
  handler: async (input, { tx, audit, user }) => {
    const [notice] = await tx.insert(notices).values({
      title: input.title, body: input.body, noticeType: input.noticeType, status: "draft",
      isPinned: input.isPinned, publishAt: input.publishAt ? new Date(input.publishAt) : null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null, createdBy: user.id,
    }).returning();

    await tx.insert(noticeTargets).values(input.targets.map((t) => ({
      noticeId: notice.id, audience: t.audience, classId: t.classId ?? null,
      sectionId: t.sectionId ?? null, teacherId: t.teacherId ?? null, studentId: t.studentId ?? null,
    })));

    await audit({ action: "notice.create", module: "notices", recordType: "notice", recordId: notice.id, summary: `Created notice: ${notice.title}` });
    refresh();
    return notice;
  },
});

export const updateNoticeAction = secureAction("notices.update", {
  permission: "notices.manage",
  rateLimitPerMinute: 20,
  schema: updateNoticeSchema,
  handler: async (input, { tx, audit }) => {
    const { id, targets, ...data } = input;
    await tx.update(notices).set({ ...data, publishAt: data.publishAt ? new Date(data.publishAt) : null, expiresAt: data.expiresAt ? new Date(data.expiresAt) : null }).where(eq(notices.id, id));
    await tx.delete(noticeTargets).where(eq(noticeTargets.noticeId, id));
    await tx.insert(noticeTargets).values(targets.map((t) => ({ noticeId: id, audience: t.audience, classId: t.classId ?? null, sectionId: t.sectionId ?? null, teacherId: t.teacherId ?? null, studentId: t.studentId ?? null })));
    await audit({ action: "notice.update", module: "notices", recordType: "notice", recordId: id, summary: `Updated notice` });
    refresh();
    return { id };
  },
});

export const publishNoticeAction = secureAction("notices.publish", {
  permission: "notices.manage",
  rateLimitPerMinute: 20,
  schema: publishNoticeSchema,
  handler: async (input, { tx, audit, user }) => {
    await tx.update(notices).set({ status: "published", publishedBy: user.id, publishAt: new Date() }).where(eq(notices.id, input.id));
    await audit({ action: "notice.publish", module: "notices", recordType: "notice", recordId: input.id, summary: `Published notice` });
    refresh();
    return { id: input.id };
  },
});

export const archiveNoticeAction = secureAction("notices.archive", {
  permission: "notices.manage",
  rateLimitPerMinute: 20,
  schema: archiveNoticeSchema,
  handler: async (input, { tx, audit }) => {
    await tx.update(notices).set({ status: "archived" }).where(eq(notices.id, input.id));
    await audit({ action: "notice.archive", module: "notices", recordType: "notice", recordId: input.id, summary: `Archived notice` });
    refresh();
    return { id: input.id };
  },
});

"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { academicSessions } from "@/db/schema";
import { createSessionSchema, deleteAssignmentSchema, updateSessionSchema } from "./schemas";

function refreshAll() {
  revalidatePath("/admin/sessions");
  revalidatePath("/admin/classes");
  revalidatePath("/admin/sections");
  revalidatePath("/admin/subjects");
  revalidatePath("/admin/class-subjects");
  revalidatePath("/admin/assignments");
  revalidatePath("/admin/rollover");
}

export const createSessionAction = secureAction("academic.session_create", {
  permission: "academic.sessions.manage",
  rateLimitPerMinute: 20,
  schema: createSessionSchema,
  handler: async (input, { tx, audit }) => {
    if (input.isCurrent) {
      await tx.update(academicSessions).set({ isCurrent: false }).where(eq(academicSessions.isCurrent, true));
    }
    const [row] = await tx.insert(academicSessions).values({ ...input, status: "planned" }).returning();
    await audit({ action: "session.create", module: "academic", recordType: "academic_session", recordId: row.id, summary: `Created session ${row.name}`, newData: { name: row.name, startDate: row.startDate, endDate: row.endDate } });
    refreshAll();
    return row;
  },
});

export const updateSessionAction = secureAction("academic.session_update", {
  permission: "academic.sessions.manage",
  rateLimitPerMinute: 20,
  schema: updateSessionSchema,
  handler: async (input, { tx, audit }) => {
    const { id, ...data } = input;
    const before = await tx.select().from(academicSessions).where(eq(academicSessions.id, id)).limit(1);
    if (!before[0]) throw new AppError("NOT_FOUND", "Session not found.");
    if (data.isCurrent) {
      await tx.update(academicSessions).set({ isCurrent: false }).where(eq(academicSessions.isCurrent, true));
    }
    const [row] = await tx.update(academicSessions).set(data).where(eq(academicSessions.id, id)).returning();
    await audit({ action: "session.update", module: "academic", recordType: "academic_session", recordId: id, summary: `Updated session ${row.name}`, oldData: { name: before[0].name }, newData: { name: row.name } });
    refreshAll();
    return row;
  },
});

export const setCurrentSessionAction = secureAction("academic.session_set_current", {
  permission: "academic.sessions.manage",
  rateLimitPerMinute: 10,
  schema: deleteAssignmentSchema,
  handler: async (input, { tx, audit }) => {
    await tx.update(academicSessions).set({ isCurrent: false }).where(eq(academicSessions.isCurrent, true));
    const [row] = await tx.update(academicSessions).set({ isCurrent: true, status: "active" }).where(eq(academicSessions.id, input.id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Session not found.");
    await audit({ action: "session.set_current", module: "academic", recordType: "academic_session", recordId: input.id, summary: `Set ${row.name} as the current session` });
    refreshAll();
    return row;
  },
});

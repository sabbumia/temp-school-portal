"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { timetableEntries, timetablePeriods } from "@/db/schema";
import { createEntrySchema, createPeriodSchema } from "./schemas";
import { z } from "zod";

function refresh() { revalidatePath("/admin/timetable"); }

export const createPeriodAction = secureAction("timetable.period_create", {
  permission: "timetable.manage",
  rateLimitPerMinute: 20,
  schema: createPeriodSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.insert(timetablePeriods).values(input).returning();
    await audit({ action: "period.create", module: "timetable", recordType: "timetable_period", recordId: row.id, summary: `Created period ${row.name}` });
    refresh();
    return row;
  },
});

export const createEntryAction = secureAction("timetable.entry_create", {
  permission: "timetable.manage",
  rateLimitPerMinute: 30,
  schema: createEntrySchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.insert(timetableEntries).values({ ...input, room: input.room ?? null }).returning();
    await audit({ action: "timetable_entry.create", module: "timetable", recordType: "timetable_entry", recordId: row.id, summary: `Added timetable entry` });
    refresh();
    return row;
  },
});

const deleteEntrySchema = z.object({ id: z.uuid() });

export const deleteEntryAction = secureAction("timetable.entry_delete", {
  permission: "timetable.manage",
  rateLimitPerMinute: 10,
  schema: deleteEntrySchema,
  handler: async (input, { tx, audit }) => {
    await tx.delete(timetableEntries).where(eq(timetableEntries.id, input.id));
    await audit({ action: "timetable_entry.delete", module: "timetable", recordType: "timetable_entry", recordId: input.id, summary: `Deleted timetable entry` });
    refresh();
    return { id: input.id };
  },
});

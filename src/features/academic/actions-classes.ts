"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { classes, sections } from "@/db/schema";
import { createClassSchema, createSectionSchema, deleteAssignmentSchema, updateClassSchema, updateSectionSchema } from "./schemas";

function refreshAll() {
  revalidatePath("/admin/sessions");
  revalidatePath("/admin/classes");
  revalidatePath("/admin/sections");
  revalidatePath("/admin/subjects");
  revalidatePath("/admin/class-subjects");
  revalidatePath("/admin/assignments");
  revalidatePath("/admin/rollover");
}

export const createClassAction = secureAction("academic.class_create", {
  permission: "classes.manage",
  rateLimitPerMinute: 20,
  schema: createClassSchema,
  handler: async (input, { tx, audit }) => {
    const data = { ...input, promotesToClassId: input.promotesToClassId || null };
    const [row] = await tx.insert(classes).values(data).returning();
    await audit({ action: "class.create", module: "academic", recordType: "class", recordId: row.id, summary: `Created class ${row.name}`, newData: { name: row.name, code: row.code } });
    refreshAll();
    return row;
  },
});

export const updateClassAction = secureAction("academic.class_update", {
  permission: "classes.manage",
  rateLimitPerMinute: 20,
  schema: updateClassSchema,
  handler: async (input, { tx, audit }) => {
    const { id, ...rest } = input;
    const data = { ...rest, promotesToClassId: rest.promotesToClassId || null };
    const [row] = await tx.update(classes).set(data).where(eq(classes.id, id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Class not found.");
    await audit({ action: "class.update", module: "academic", recordType: "class", recordId: id, summary: `Updated class ${row.name}` });
    refreshAll();
    return row;
  },
});

export const createSectionAction = secureAction("academic.section_create", {
  permission: "sections.manage",
  rateLimitPerMinute: 30,
  schema: createSectionSchema,
  handler: async (input, { tx, audit }) => {
    const data = { ...input, classTeacherId: input.classTeacherId || null, capacity: input.capacity ?? null, room: input.room || null };
    const [row] = await tx.insert(sections).values(data).returning();
    await audit({ action: "section.create", module: "academic", recordType: "section", recordId: row.id, summary: `Created section ${row.name}` });
    refreshAll();
    return row;
  },
});

export const updateSectionAction = secureAction("academic.section_update", {
  permission: "sections.manage",
  rateLimitPerMinute: 30,
  schema: updateSectionSchema,
  handler: async (input, { tx, audit }) => {
    const { id, ...rest } = input;
    const data = { ...rest, classTeacherId: rest.classTeacherId || null, capacity: rest.capacity ?? null, room: rest.room || null };
    const [row] = await tx.update(sections).set(data).where(eq(sections.id, id)).returning();
    if (!row) throw new AppError("NOT_FOUND", "Section not found.");
    await audit({ action: "section.update", module: "academic", recordType: "section", recordId: id, summary: `Updated section ${row.name}` });
    refreshAll();
    return row;
  },
});

export const deleteSectionAction = secureAction("academic.section_delete", {
  permission: "sections.manage",
  rateLimitPerMinute: 10,
  schema: deleteAssignmentSchema,
  handler: async (input, { tx, audit }) => {
    const [row] = await tx.select({ name: sections.name }).from(sections).where(eq(sections.id, input.id)).limit(1);
    if (!row) throw new AppError("NOT_FOUND", "Section not found.");
    await tx.delete(sections).where(eq(sections.id, input.id));
    await audit({ action: "section.delete", module: "academic", recordType: "section", recordId: input.id, summary: `Deleted section ${row.name}` });
    refreshAll();
    return { id: input.id };
  },
});

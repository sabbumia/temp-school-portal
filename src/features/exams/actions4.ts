"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { secureAction } from "@/lib/secure-action";
import { examClasses, examResults } from "@/db/schema";
import { publishResultsSchema, unpublishResultsSchema } from "./schemas";

function refresh() { revalidatePath("/admin/exams"); revalidatePath("/teacher/marks"); }

export const publishResultsAction = secureAction("results.publish", {
  permission: "results.publish",
  rateLimitPerMinute: 10,
  schema: publishResultsSchema,
  handler: async (input, { tx, audit }) => {
    await tx.update(examResults).set({ isPublished: true }).where(eq(examResults.examClassId, input.examClassId));
    await tx.update(examClasses).set({ status: "published", publishedAt: new Date() }).where(eq(examClasses.id, input.examClassId));
    await audit({ action: "results.publish", module: "exams", recordType: "exam_results", summary: `Published results` });
    refresh();
    return { ok: true };
  },
});

export const unpublishResultsAction = secureAction("results.unpublish", {
  permission: "results.unpublish",
  rateLimitPerMinute: 5,
  schema: unpublishResultsSchema,
  handler: async (input, { tx, audit }) => {
    await tx.update(examResults).set({ isPublished: false }).where(eq(examResults.examClassId, input.examClassId));
    await tx.update(examClasses).set({ status: "completed" }).where(eq(examClasses.id, input.examClassId));
    await audit({ action: "results.unpublish", module: "exams", recordType: "exam_results", summary: `Unpublished results` });
    refresh();
    return { ok: true };
  },
});

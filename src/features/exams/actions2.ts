"use server";

import { revalidatePath } from "next/cache";
import { marks } from "@/db/schema";
import { secureAction } from "@/lib/secure-action";
import { marksEntrySchema } from "./schemas";

function refresh() { revalidatePath("/admin/exams"); revalidatePath("/teacher/marks"); }

export const saveMarksAction = secureAction("marks.save", {
  permission: "marks.enter",
  rateLimitPerMinute: 30,
  schema: marksEntrySchema,
  handler: async (input, { tx, audit, user }) => {
    for (const r of input.records) {
      await tx.insert(marks).values({ examSubjectId: input.examSubjectId, enrollmentId: r.enrollmentId, markStatus: r.markStatus, marksObtained: r.marksObtained ?? null, enteredBy: user.id, enteredAt: new Date() })
        .onConflictDoUpdate({ target: [marks.examSubjectId, marks.enrollmentId], set: { markStatus: r.markStatus, marksObtained: r.marksObtained ?? null, enteredBy: user.id, enteredAt: new Date() } });
    }
    await audit({ action: "marks.save", module: "exams", recordType: "marks", summary: `Saved marks for ${input.records.length} students` });
    refresh();
    return { count: input.records.length };
  },
});

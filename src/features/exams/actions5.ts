"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { secureAction } from "@/lib/secure-action";
import { reportCardRemarks } from "@/db/schema";
import { saveRemarksSchema } from "./schemas";

export const saveRemarksAction = secureAction("exams.save_remarks", {
  permission: "marks.enter",
  rateLimitPerMinute: 30,
  schema: saveRemarksSchema,
  handler: async (input, { tx, audit }) => {
    await tx.insert(reportCardRemarks).values(input).onConflictDoUpdate({
      target: [reportCardRemarks.examClassId, reportCardRemarks.enrollmentId],
      set: { classTeacherRemark: input.classTeacherRemark ?? null, adminRemark: input.adminRemark ?? null, conductGrade: input.conductGrade ?? null },
    });
    await audit({ action: "remarks.save", module: "exams", recordType: "report_card_remarks", summary: `Saved remarks` });
    revalidatePath("/admin/exams");
    return { ok: true };
  },
});

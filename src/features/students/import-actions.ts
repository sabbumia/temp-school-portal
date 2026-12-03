"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/lib/action-result";
import { issueConfirmToken, verifyConfirmToken } from "@/lib/confirm-token";
import { CSV_MAX_BYTES } from "@/lib/csv";
import { todayIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { getCurrentSession } from "@/lib/school";
import { secureAction } from "@/lib/secure-action";
import { getTimezone } from "@/lib/settings";
import { applyStudentImport } from "./import-apply";
import { analyseStudentImport } from "./import-analyse";

const KIND = "students.import";

const importSchema = z.object({
  csv: z.string().max(CSV_MAX_BYTES, "The file is larger than 1 MB."),
  includeWarnings: z.boolean(),
  createLogins: z.boolean(),
});

/** What the token is bound to: the exact file and the two options that change the outcome. */
const bound = (v: z.infer<typeof importSchema>) => JSON.stringify([v.csv, v.includeWarnings, v.createLogins]);

/**
 * Step 1 (blueprint 10.5): read-only. Reports every row and, when something can
 * be imported, returns a token for exactly this file. Reserves no numbers.
 */
export const previewStudentImportAction = secureAction("students.import_preview", {
  permission: "students.create",
  rateLimitPerMinute: 20,
  schema: importSchema,
  handler: async (input, { user, tx }) => {
    const session = await getCurrentSession();
    const today = todayIn(await getTimezone());
    const analysis = await analyseStudentImport(tx, input.csv, {
      today,
      sessionId: session?.id ?? null,
      includeWarnings: input.includeWarnings,
    });
    const token =
      analysis.ready.length > 0 ? issueConfirmToken(env.BETTER_AUTH_SECRET, KIND, user.id, bound(input)) : null;
    return { reports: analysis.reports, counts: analysis.counts, importable: analysis.ready.length, token };
  },
});

const confirmSchema = importSchema.extend({ token: z.string().min(10).max(200) });

/**
 * Step 2: verifies the token, re-runs the analysis inside the transaction (the
 * data may have changed since the preview) and applies the rows all-or-nothing.
 * Temporary passwords are returned once and never written to the audit log.
 */
export const confirmStudentImportAction = secureAction("students.import_confirm", {
  permission: "students.create",
  rateLimitPerMinute: 5,
  schema: confirmSchema,
  handler: async (input, { user, tx, audit }) => {
    if (!verifyConfirmToken(env.BETTER_AUTH_SECRET, input.token, KIND, user.id, bound(input))) {
      throw new AppError("INVALID_STATE", "This preview has expired or the file changed. Check the file again.");
    }
    const session = await getCurrentSession();
    const today = todayIn(await getTimezone());
    const analysis = await analyseStudentImport(tx, input.csv, {
      today,
      sessionId: session?.id ?? null,
      includeWarnings: input.includeWarnings,
    });
    if (analysis.ready.length === 0) throw new AppError("INVALID_STATE", "Nothing in this file can be imported now.");

    const imported = await applyStudentImport(tx, analysis.ready, {
      actorId: user.id,
      currentSessionId: session?.id ?? null,
      createLogins: input.createLogins,
    });
    await audit({
      action: "student.import",
      module: "students",
      recordType: "student_import",
      summary: `Imported ${imported.length} students (${analysis.counts.families} families)`,
      newData: {
        imported: imported.length,
        skipped: analysis.counts.total - imported.length,
        families: analysis.counts.families,
        loginsCreated: input.createLogins,
        firstCode: imported[0]?.studentCode,
        lastCode: imported[imported.length - 1]?.studentCode,
      },
    });
    revalidatePath("/admin/students");
    return {
      imported: imported.map((s) => ({
        line: s.line,
        fullName: s.fullName,
        studentCode: s.studentCode,
        admissionNo: s.admissionNo,
        rollNo: s.rollNo,
        username: s.username,
        temporaryPassword: s.temporaryPassword,
      })),
      skipped: analysis.counts.total - imported.length,
    };
  },
});

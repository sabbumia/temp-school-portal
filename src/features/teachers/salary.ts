import "server-only";
import { desc, eq } from "drizzle-orm";
import type { DbOrTx, Tx } from "@/db/client";
import { teacherSalaries } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { uniqueViolation } from "@/lib/db-errors";
import { getSettingTx } from "@/lib/settings";
import { blankToNull } from "@/lib/validators";
import type { SalaryInput } from "./schemas";

/**
 * Salary history (blueprint 6.3): its own table, Admin only, behind the
 * `features.salary_enabled` flag. Ordinary teacher queries never join it.
 */

export async function assertSalaryEnabled(tx: DbOrTx) {
  if (!(await getSettingTx(tx, "features.salary_enabled"))) {
    throw new AppError("INVALID_STATE", "Salary records are switched off in Settings.");
  }
}

/** Salary rows, newest first. Amounts stay strings (exact decimals). */
export async function listSalaries(tx: DbOrTx, teacherId: string) {
  return tx
    .select()
    .from(teacherSalaries)
    .where(eq(teacherSalaries.teacherId, teacherId))
    .orderBy(desc(teacherSalaries.effectiveFrom));
}

export async function addSalary(tx: Tx, input: SalaryInput, actorId: string) {
  await assertSalaryEnabled(tx);
  try {
    const [row] = await tx
      .insert(teacherSalaries)
      .values({
        teacherId: input.teacherId,
        effectiveFrom: input.effectiveFrom,
        basicAmount: input.basicAmount,
        allowances: input.allowances,
        deductions: input.deductions,
        notes: blankToNull(input.notes),
        recordedBy: actorId,
      })
      .returning();
    return row;
  } catch (error) {
    if (uniqueViolation(error)?.constraint === "teacher_salaries_teacher_from_unique") {
      throw new AppError("CONFLICT", "A salary record already starts on that date.", {
        effectiveFrom: ["A salary record already starts on that date."],
      });
    }
    throw error;
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { secureAction } from "@/lib/secure-action";
import { expenses } from "@/db/schema";

const createExpenseSchema = z.object({
  expenseDate: z.string(), category: z.string().trim().min(1), description: z.string().trim().min(1),
  amount: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount"),
  methodId: z.string().uuid().optional(), paidTo: z.string().max(200).optional(),
});

export const createExpenseAction = secureAction("expenses.create", {
  permission: "expenses.manage",
  rateLimitPerMinute: 20,
  schema: createExpenseSchema,
  handler: async (input, { tx, audit, user }) => {
    const [row] = await tx.insert(expenses).values({ ...input, methodId: input.methodId ?? null, paidTo: input.paidTo ?? null, recordedBy: user.id }).returning();
    await audit({ action: "expense.create", module: "expenses", recordType: "expense", recordId: row.id, summary: `Expense: ${input.amount} - ${input.description}` });
    revalidatePath("/admin/expenses");
    return row;
  },
});

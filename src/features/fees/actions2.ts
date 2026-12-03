"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { paymentAllocations, payments, studentFees } from "@/db/schema";
import { collectPaymentSchema, voidPaymentSchema } from "./schemas";
import { getSetting } from "@/lib/settings";

function refresh() { revalidatePath("/admin/fees"); revalidatePath("/student/fees"); }

/* ------------------------------------------------------------------ */
/* Collect Payment                                                    */
/* ------------------------------------------------------------------ */

export const collectPaymentAction = secureAction("fees.collect_payment", {
  permission: "fees.collect",
  rateLimitPerMinute: 30,
  schema: collectPaymentSchema,
  handler: async (input, { tx, audit, user }) => {
    // Generate receipt number
    const prefix = await getSetting("receipt.prefix");
    const seqResult = await tx.execute<{ nextval: string }>(sql`select nextval('receipt_seq') as nextval`);
    const nextVal = seqResult.rows[0]?.nextval ?? "1";
    const receiptNo = `${prefix}-${String(nextVal).padStart(6, "0")}`;

    // Verify allocations match amount
    const allocTotal = input.allocations.reduce((sum, a) => sum + Number(a.amount), 0);
    if (Math.abs(allocTotal - Number(input.amount)) > 0.01) throw new AppError("VALIDATION", "Allocation amounts must equal the payment amount.");

    // Verify fee items exist and are not overpaid
    for (const a of input.allocations) {
      const [fee] = await tx.select().from(studentFees).where(eq(studentFees.id, a.studentFeeId)).limit(1);
      if (!fee) throw new AppError("NOT_FOUND", `Fee item ${a.studentFeeId} not found.`);
      const remaining = Number(fee.netAmount) - Number(fee.paidAmount);
      if (Number(a.amount) > remaining) throw new AppError("VALIDATION", `Payment exceeds the remaining balance for one fee item.`);
    }

    const [payment] = await tx.insert(payments).values({
      receiptNo, studentId: input.studentId, paymentDate: input.paymentDate, amount: input.amount,
      methodId: input.methodId, referenceNo: input.referenceNo ?? null, payerName: input.payerName ?? null,
      receivedBy: user.id, notes: input.notes ?? null,
    }).returning();

    for (const a of input.allocations) {
      await tx.insert(paymentAllocations).values({ paymentId: payment.id, studentFeeId: a.studentFeeId, amount: a.amount });
      await tx.update(studentFees).set({
        paidAmount: sql`${studentFees.paidAmount} + ${a.amount}`,
        status: sql`case when ${studentFees.paidAmount} + ${a.amount} >= ${studentFees.netAmount} then 'paid' else 'partial' end`,
      }).where(eq(studentFees.id, a.studentFeeId));
    }

    await audit({ action: "payment.collect", module: "fees", recordType: "payment", recordId: payment.id, summary: `Payment ${receiptNo}: ${input.amount}`, newData: { receiptNo, amount: input.amount } });
    refresh();
    return { id: payment.id, receiptNo };
  },
});

/* ------------------------------------------------------------------ */
/* Void Payment                                                       */
/* ------------------------------------------------------------------ */

export const voidPaymentAction = secureAction("fees.void_payment", {
  permission: "payments.correct",
  rateLimitPerMinute: 10,
  schema: voidPaymentSchema,
  handler: async (input, { tx, audit, user }) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, input.id)).limit(1);
    if (!payment) throw new AppError("NOT_FOUND", "Payment not found.");
    if (payment.status === "voided") throw new AppError("INVALID_STATE", "Payment is already voided.");

    // Reverse allocations
    const allocs = await tx.select().from(paymentAllocations).where(eq(paymentAllocations.paymentId, input.id));
    for (const a of allocs) {
      await tx.update(studentFees).set({
        paidAmount: sql`${studentFees.paidAmount} - ${a.amount}`,
        status: sql`case when ${studentFees.paidAmount} - ${a.amount} <= 0 then 'unpaid' when ${studentFees.paidAmount} - ${a.amount} < ${studentFees.netAmount} then 'partial' else 'paid' end`,
      }).where(eq(studentFees.id, a.studentFeeId));
    }

    await tx.update(payments).set({ status: "voided", voidedAt: new Date(), voidedBy: user.id, voidReason: input.reason }).where(eq(payments.id, input.id));
    await audit({ action: "payment.void", module: "fees", recordType: "payment", recordId: input.id, summary: `Voided payment ${payment.receiptNo}`, newData: { reason: input.reason } });
    refresh();
    return { id: input.id };
  },
});

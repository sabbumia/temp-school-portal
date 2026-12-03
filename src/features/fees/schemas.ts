import { z } from "zod";
import { isoDate } from "@/lib/validators";

export const FEE_FREQUENCIES = ["one_time", "monthly", "termly", "annual", "ad_hoc"] as const;
export const ADJUSTMENT_TYPES = ["discount", "scholarship", "waiver"] as const;
export const VALUE_TYPES = ["fixed", "percent"] as const;
export const FEE_STATUSES = ["unpaid", "partial", "paid", "cancelled"] as const;
export const PAYMENT_STATUSES = ["completed", "voided"] as const;

/* ------------------------------------------------------------------ */
/* Fee Heads                                                          */
/* ------------------------------------------------------------------ */

export const createFeeHeadSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100),
  code: z.string().trim().min(1, "Enter a code").max(20),
  frequency: z.enum(FEE_FREQUENCIES, { message: "Choose a frequency" }),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0),
});

export type CreateFeeHeadInput = z.infer<typeof createFeeHeadSchema>;

/* ------------------------------------------------------------------ */
/* Fee Structures                                                     */
/* ------------------------------------------------------------------ */

export const createFeeStructureSchema = z.object({
  sessionId: z.uuid("Choose a session"),
  classId: z.uuid("Choose a class"),
  feeHeadId: z.uuid("Choose a fee head"),
  amount: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount"),
  dueDay: z.number().int().min(1).max(28).nullable().optional(),
});

export type CreateFeeStructureInput = z.infer<typeof createFeeStructureSchema>;

/* ------------------------------------------------------------------ */
/* Fee Adjustments (Discounts)                                        */
/* ------------------------------------------------------------------ */

export const createAdjustmentSchema = z.object({
  enrollmentId: z.uuid("Choose a student"),
  feeHeadId: z.uuid("Choose a fee head").optional(),
  adjustmentType: z.enum(ADJUSTMENT_TYPES, { message: "Choose a type" }),
  valueType: z.enum(VALUE_TYPES, { message: "Choose fixed or percent" }),
  value: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter a value"),
  reason: z.string().trim().min(5, "Give a reason").max(500),
  validFrom: isoDate("valid from"),
  validTo: isoDate("valid to").optional(),
});

/* ------------------------------------------------------------------ */
/* Dues Generation                                                    */
/* ------------------------------------------------------------------ */

export const generateDuesSchema = z.object({
  sessionId: z.uuid(),
  classId: z.uuid().optional(),
  periodMonth: isoDate("period month").optional(),
});

/* ------------------------------------------------------------------ */
/* Payment Collection                                                 */
/* ------------------------------------------------------------------ */

export const collectPaymentSchema = z.object({
  studentId: z.uuid("Choose a student"),
  paymentDate: isoDate("payment date"),
  amount: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount"),
  methodId: z.uuid("Choose a payment method"),
  referenceNo: z.string().max(100).optional(),
  payerName: z.string().max(200).optional(),
  notes: z.string().max(500).optional(),
  allocations: z.array(z.object({
    studentFeeId: z.uuid(),
    amount: z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount"),
  })).min(1, "Allocate the payment to at least one fee item"),
});

/* ------------------------------------------------------------------ */
/* Void Payment                                                       */
/* ------------------------------------------------------------------ */

export const voidPaymentSchema = z.object({
  id: z.uuid(),
  reason: z.string().trim().min(5, "Give a reason").max(500),
});

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgTable,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdOnly, pk, timestamps, tstz } from "./_helpers";
import { users } from "./a-identity";
import { students } from "./b-people";
import { academicSessions, classes, studentEnrollments } from "./c-academic";

/* ------------------------------------------------------------------ */
/* Group E: fees and accounts                                          */
/* Payments never edit a fee row's amount; they add allocation rows.   */
/* ------------------------------------------------------------------ */

export const feeHeads = pgTable(
  "fee_heads",
  {
    id: pk(),
    name: text("name").notNull(),
    code: text("code").notNull().unique(),
    frequency: text("frequency").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check(
      "fee_heads_frequency_check",
      sql`${t.frequency} in ('one_time', 'monthly', 'termly', 'annual', 'ad_hoc')`,
    ),
  ],
);

export const feeStructures = pgTable(
  "fee_structures",
  {
    id: pk(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    feeHeadId: uuid("fee_head_id")
      .notNull()
      .references(() => feeHeads.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    dueDay: smallint("due_day"),
    ...timestamps,
  },
  (t) => [
    unique("fee_structures_unique").on(t.sessionId, t.classId, t.feeHeadId),
    check("fee_structures_amount_check", sql`${t.amount} >= 0`),
    check(
      "fee_structures_due_day_check",
      sql`${t.dueDay} is null or (${t.dueDay} between 1 and 28)`,
    ),
  ],
);

export const feeAdjustments = pgTable(
  "fee_adjustments",
  {
    id: pk(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "restrict" }),
    feeHeadId: uuid("fee_head_id").references(() => feeHeads.id, {
      onDelete: "restrict",
    }),
    adjustmentType: text("adjustment_type").notNull(),
    valueType: text("value_type").notNull(),
    value: numeric("value", { precision: 12, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    validFrom: date("valid_from", { mode: "string" }).notNull(),
    validTo: date("valid_to", { mode: "string" }),
    approvedBy: uuid("approved_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index("fee_adjustments_enrollment_idx").on(t.enrollmentId),
    check(
      "fee_adjustments_type_check",
      sql`${t.adjustmentType} in ('discount', 'scholarship', 'waiver')`,
    ),
    check(
      "fee_adjustments_value_type_check",
      sql`${t.valueType} in ('fixed', 'percent')`,
    ),
    check(
      "fee_adjustments_value_check",
      sql`${t.value} >= 0 and (${t.valueType} <> 'percent' or ${t.value} <= 100)`,
    ),
  ],
);

export const studentFees = pgTable(
  "student_fees",
  {
    id: pk(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => studentEnrollments.id, { onDelete: "restrict" }),
    feeHeadId: uuid("fee_head_id")
      .notNull()
      .references(() => feeHeads.id, { onDelete: "restrict" }),
    feeStructureId: uuid("fee_structure_id").references(() => feeStructures.id, {
      onDelete: "restrict",
    }),
    source: text("source").notNull(),
    periodMonth: date("period_month", { mode: "string" }),
    title: text("title").notNull(),
    baseAmount: numeric("base_amount", { precision: 12, scale: 2 }).notNull(),
    discountAmount: numeric("discount_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    netAmount: numeric("net_amount", { precision: 12, scale: 2 }).generatedAlwaysAs(
      sql`base_amount - discount_amount`,
    ),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    dueDate: date("due_date", { mode: "string" }),
    status: text("status").notNull().default("unpaid"),
    cancelReason: text("cancel_reason"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("student_fees_generated_unique")
      .on(t.enrollmentId, t.feeHeadId, t.periodMonth)
      .where(sql`${t.source} = 'generated'`),
    index("student_fees_enrollment_status_idx").on(t.enrollmentId, t.status),
    index("student_fees_due_open_idx")
      .on(t.dueDate)
      .where(sql`${t.status} in ('unpaid', 'partial')`),
    check("student_fees_source_check", sql`${t.source} in ('generated', 'manual')`),
    check(
      "student_fees_status_check",
      sql`${t.status} in ('unpaid', 'partial', 'paid', 'cancelled')`,
    ),
    check(
      "student_fees_amounts_check",
      sql`${t.baseAmount} >= 0 and ${t.discountAmount} >= 0 and ${t.discountAmount} <= ${t.baseAmount}`,
    ),
    check(
      "student_fees_paid_check",
      sql`${t.paidAmount} >= 0 and ${t.paidAmount} <= (${t.baseAmount} - ${t.discountAmount})`,
    ),
  ],
);

export const paymentMethods = pgTable("payment_methods", {
  id: pk(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  requiresReference: boolean("requires_reference").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
});

export const payments = pgTable(
  "payments",
  {
    id: pk(),
    receiptNo: text("receipt_no").notNull().unique(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    paymentDate: date("payment_date", { mode: "string" }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    methodId: uuid("method_id")
      .notNull()
      .references(() => paymentMethods.id, { onDelete: "restrict" }),
    referenceNo: text("reference_no"),
    payerName: text("payer_name"),
    receivedBy: uuid("received_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    status: text("status").notNull().default("completed"),
    voidedAt: tstz("voided_at"),
    voidedBy: uuid("voided_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    voidReason: text("void_reason"),
    notes: text("notes"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("payments_method_reference_unique")
      .on(t.methodId, t.referenceNo)
      .where(sql`${t.referenceNo} is not null and ${t.status} = 'completed'`),
    index("payments_student_date_idx").on(t.studentId, t.paymentDate.desc()),
    index("payments_date_idx").on(t.paymentDate),
    check("payments_amount_check", sql`${t.amount} > 0`),
    check("payments_status_check", sql`${t.status} in ('completed', 'voided')`),
    check(
      "payments_void_fields_check",
      sql`(${t.status} = 'voided' and ${t.voidedAt} is not null and ${t.voidedBy} is not null and ${t.voidReason} is not null) or (${t.status} = 'completed' and ${t.voidedAt} is null and ${t.voidedBy} is null and ${t.voidReason} is null)`,
    ),
  ],
);

export const paymentAllocations = pgTable(
  "payment_allocations",
  {
    id: pk(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "restrict" }),
    studentFeeId: uuid("student_fee_id")
      .notNull()
      .references(() => studentFees.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    ...createdOnly,
  },
  (t) => [
    unique("payment_allocations_unique").on(t.paymentId, t.studentFeeId),
    index("payment_allocations_fee_idx").on(t.studentFeeId),
    check("payment_allocations_amount_check", sql`${t.amount} > 0`),
  ],
);


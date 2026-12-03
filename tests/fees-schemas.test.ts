import { describe, expect, it } from "vitest";
import { createFeeHeadSchema, createFeeStructureSchema, collectPaymentSchema, voidPaymentSchema } from "@/features/fees/schemas";

describe("fees schemas", () => {
  it("accepts a valid fee head", () => {
    const r = createFeeHeadSchema.safeParse({ name: "Tuition Fee", code: "TUITION", frequency: "monthly", isActive: true, sortOrder: 1 });
    expect(r.success).toBe(true);
  });

  it("rejects invalid frequency", () => {
    const r = createFeeHeadSchema.safeParse({ name: "Test", code: "T", frequency: "weekly", isActive: true, sortOrder: 0 });
    expect(r.success).toBe(false);
  });

  it("accepts a valid fee structure", () => {
    const r = createFeeStructureSchema.safeParse({
      sessionId: "123e4567-e89b-12d3-a456-426614174000",
      classId: "123e4567-e89b-12d3-a456-426614174001",
      feeHeadId: "123e4567-e89b-12d3-a456-426614174002",
      amount: "500.00",
    });
    expect(r.success).toBe(true);
  });

  it("accepts a valid payment", () => {
    const r = collectPaymentSchema.safeParse({
      studentId: "123e4567-e89b-12d3-a456-426614174000",
      paymentDate: "2026-12-01",
      amount: "1000.00",
      methodId: "123e4567-e89b-12d3-a456-426614174001",
      allocations: [{ studentFeeId: "123e4567-e89b-12d3-a456-426614174002", amount: "1000.00" }],
    });
    expect(r.success).toBe(true);
  });

  it("rejects payment without allocations", () => {
    const r = collectPaymentSchema.safeParse({
      studentId: "123e4567-e89b-12d3-a456-426614174000",
      paymentDate: "2026-12-01",
      amount: "1000.00",
      methodId: "123e4567-e89b-12d3-a456-426614174001",
      allocations: [],
    });
    expect(r.success).toBe(false);
  });

  it("accepts a valid void", () => {
    const r = voidPaymentSchema.safeParse({ id: "123e4567-e89b-12d3-a456-426614174000", reason: "Entered wrong amount by mistake" });
    expect(r.success).toBe(true);
  });

  it("rejects void with short reason", () => {
    const r = voidPaymentSchema.safeParse({ id: "123e4567-e89b-12d3-a456-426614174000", reason: "oops" });
    expect(r.success).toBe(false);
  });
});

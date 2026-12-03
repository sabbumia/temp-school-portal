import { describe, expect, it } from "vitest";
import { uploadDocumentSchema } from "@/features/documents/schemas";

describe("documents schemas", () => {
  it("accepts a valid document upload", () => {
    const r = uploadDocumentSchema.safeParse({
      fileId: "123e4567-e89b-12d3-a456-426614174000",
      studentId: "123e4567-e89b-12d3-a456-426614174001",
      category: "birth_certificate",
      title: "Birth certificate",
      visibleToStudent: false,
    });
    expect(r.success).toBe(true);
  });

  it("rejects missing fileId", () => {
    const r = uploadDocumentSchema.safeParse({
      studentId: "123e4567-e89b-12d3-a456-426614174001",
      category: "birth_certificate",
      title: "Birth certificate",
      visibleToStudent: false,
    });
    expect(r.success).toBe(false);
  });

  it("rejects invalid category", () => {
    const r = uploadDocumentSchema.safeParse({
      fileId: "123e4567-e89b-12d3-a456-426614174000",
      category: "invalid",
      title: "Test",
      visibleToStudent: false,
    });
    expect(r.success).toBe(false);
  });
});

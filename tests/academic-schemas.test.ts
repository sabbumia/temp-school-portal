import { describe, expect, it } from "vitest";
import {
  createAssignmentSchema,
  createClassSchema,
  createClassSubjectSchema,
  createSectionSchema,
  createSessionSchema,
  createSubjectSchema,
} from "@/features/academic/schemas";

describe("academic schemas", () => {
  it("accepts a valid session", () => {
    const r = createSessionSchema.safeParse({ name: "2026-2027", startDate: "2026-01-01", endDate: "2026-12-31", isCurrent: false });
    expect(r.success).toBe(true);
  });

  it("rejects a session where end is before start", () => {
    const r = createSessionSchema.safeParse({ name: "Bad", startDate: "2026-12-31", endDate: "2026-01-01", isCurrent: false });
    expect(r.success).toBe(false);
  });

  it("accepts a valid class", () => {
    const r = createClassSchema.safeParse({ name: "Class 1", code: "C1", levelOrder: 1, isActive: true });
    expect(r.success).toBe(true);
  });

  it("rejects a class without a name", () => {
    const r = createClassSchema.safeParse({ name: "", code: "C1", levelOrder: 1, isActive: true });
    expect(r.success).toBe(false);
  });

  it("accepts a valid section", () => {
    const r = createSectionSchema.safeParse({
      sessionId: "123e4567-e89b-12d3-a456-426614174000",
      classId: "123e4567-e89b-12d3-a456-426614174001",
      name: "A",
    });
    expect(r.success).toBe(true);
  });

  it("accepts a valid subject", () => {
    const r = createSubjectSchema.safeParse({ name: "Mathematics", code: "MATH", subjectType: "core", isActive: true });
    expect(r.success).toBe(true);
  });

  it("rejects an invalid subject type", () => {
    const r = createSubjectSchema.safeParse({ name: "Math", code: "MATH", subjectType: "invalid", isActive: true });
    expect(r.success).toBe(false);
  });

  it("accepts a valid class subject", () => {
    const r = createClassSubjectSchema.safeParse({
      sessionId: "123e4567-e89b-12d3-a456-426614174000",
      classId: "123e4567-e89b-12d3-a456-426614174001",
      subjectId: "123e4567-e89b-12d3-a456-426614174002",
      isOptional: false,
      fullMarks: "100",
      passMarks: "33",
      countsInTotal: true,
      sortOrder: 0,
    });
    expect(r.success).toBe(true);
  });

  it("rejects class subject where pass marks exceed full marks", () => {
    const r = createClassSubjectSchema.safeParse({
      sessionId: "123e4567-e89b-12d3-a456-426614174000",
      classId: "123e4567-e89b-12d3-a456-426614174001",
      subjectId: "123e4567-e89b-12d3-a456-426614174002",
      isOptional: false,
      fullMarks: "50",
      passMarks: "60",
      countsInTotal: true,
      sortOrder: 0,
    });
    expect(r.success).toBe(false);
  });

  it("accepts a valid teacher assignment", () => {
    const r = createAssignmentSchema.safeParse({
      sessionId: "123e4567-e89b-12d3-a456-426614174000",
      teacherId: "123e4567-e89b-12d3-a456-426614174001",
      sectionId: "123e4567-e89b-12d3-a456-426614174002",
      subjectId: "123e4567-e89b-12d3-a456-426614174003",
    });
    expect(r.success).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { createNoticeSchema } from "@/features/notices/schemas";

describe("notices schemas", () => {
  it("accepts a valid notice", () => {
    const r = createNoticeSchema.safeParse({
      title: "School closed tomorrow",
      body: "Due to heavy rain, school will remain closed.",
      noticeType: "urgent",
      isPinned: false,
      targets: [{ audience: "student" }],
    });
    expect(r.success).toBe(true);
  });

  it("rejects notice without targets", () => {
    const r = createNoticeSchema.safeParse({
      title: "Test", body: "Test body", noticeType: "general", isPinned: false, targets: [],
    });
    expect(r.success).toBe(false);
  });

  it("rejects invalid notice type", () => {
    const r = createNoticeSchema.safeParse({
      title: "Test", body: "Test", noticeType: "invalid", isPinned: false, targets: [{ audience: "student" }],
    });
    expect(r.success).toBe(false);
  });
});

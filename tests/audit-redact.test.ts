import { describe, expect, it } from "vitest";
import { diffFields, redact } from "@/lib/audit";

describe("audit redaction", () => {
  it("removes passwords, hashes, tokens and session ids", () => {
    const out = redact({
      username: "x",
      password: "secret",
      passwordHash: "h",
      access_token: "t",
      sessionId: "s",
      nested: { refreshToken: "r", ok: 1 },
    }) as Record<string, unknown>;
    expect(out).toEqual({ username: "x", nested: { ok: 1 } });
  });

  it("masks national id and birth registration numbers to the last 4 digits", () => {
    const out = redact({
      national_id_no: "1234567890123",
      birthRegistrationNo: "19990000111122223",
      name: "A",
    }) as Record<string, string>;
    expect(out.national_id_no).toBe("*********0123");
    expect(out.birthRegistrationNo.endsWith("2223")).toBe(true);
    expect(out.birthRegistrationNo.slice(0, -4)).toMatch(/^\*+$/);
    expect(out.name).toBe("A");
  });

  it("keeps arrays and dates serialisable", () => {
    const d = new Date("2026-01-02T03:04:05Z");
    expect(redact({ list: [{ token: "x", a: 1 }], d })).toEqual({
      list: [{ a: 1 }],
      d: d.toISOString(),
    });
  });
});

describe("diffFields", () => {
  it("returns only changed fields", () => {
    expect(diffFields({ a: 1, b: 2, c: 3 }, { a: 1, b: 9, d: 4 })).toEqual({
      before: { b: 2, c: 3, d: undefined },
      after: { b: 9, c: undefined, d: 4 },
    });
  });
});

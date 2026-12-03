import { describe, expect, it } from "vitest";
import {
  checkPassword,
  generateTemporaryPassword,
} from "@/lib/password-policy";

describe("password policy", () => {
  it("enforces 12 characters for staff and 8 for students", () => {
    expect(checkPassword("Abcdefgh1!x", "staff")).toMatch(/at least 12/);
    expect(checkPassword("Abcdefgh1!xy", "staff")).toBeNull();
    expect(checkPassword("Abcdef1", "student")).toMatch(/at least 8/);
    expect(checkPassword("Abcdef12", "student")).toBeNull();
  });

  it("blocks common passwords, case-insensitively", () => {
    expect(checkPassword("PASSWORD123", "student")).toMatch(/too common/);
    expect(checkPassword("12345678", "student")).toMatch(/too common/);
  });

  it("blocks one repeated character and the username", () => {
    expect(checkPassword("zzzzzzzzzzzz", "staff")).not.toBeNull();
    expect(checkPassword("my-admin-passphrase", "staff", "admin")).toMatch(/username/);
  });

  it("does not force composition rules", () => {
    expect(checkPassword("correct horse battery", "staff")).toBeNull();
  });

  it("rejects absurdly long input", () => {
    expect(checkPassword("a1".repeat(100), "staff")).toMatch(/at most/);
  });
});

describe("temporary password generator", () => {
  it("makes 10 characters without look-alikes", () => {
    for (let i = 0; i < 200; i++) {
      const p = generateTemporaryPassword();
      expect(p).toHaveLength(10);
      expect(p).not.toMatch(/[0O1lI]/);
    }
  });

  it("does not repeat", () => {
    const set = new Set(Array.from({ length: 500 }, () => generateTemporaryPassword()));
    expect(set.size).toBe(500);
  });
});

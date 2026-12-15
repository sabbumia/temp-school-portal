import { describe, expect, it } from "vitest";
import { formatAdmissionNo, formatEmployeeId, formatStudentCode, usernameFromCode, yearOf } from "@/lib/codes";
import { CSV_MAX_ROWS, CsvError, normaliseHeader, normaliseImportDate, parseCsv, toCsvLine } from "@/lib/csv";
import { CONFIRM_TOKEN_TTL_MS, issueConfirmToken, verifyConfirmToken } from "@/lib/confirm-token";
import { trigramSimilarity } from "@/lib/similarity";

describe("codes", () => {
  it("formats student ids, admission numbers and employee ids", () => {
    // Counter 1 prints as 101 (CODE_SEQUENCE_START).
    expect(formatStudentCode(2026, 1)).toBe("26101");
    expect(formatStudentCode(2026, 7)).toBe("26107");
    expect(formatStudentCode(2007, 1)).toBe("07101");
    expect(formatAdmissionNo(2026, 123)).toBe("ADM-2026-0123");
    expect(formatEmployeeId(1)).toBe("9101");
    expect(formatEmployeeId(12)).toBe("9112");
  });

  it("does not truncate large counters", () => {
    expect(formatStudentCode(2026, 12345)).toBe("2612445");
    expect(formatAdmissionNo(2026, 12345)).toBe("ADM-2026-12345");
  });

  it("derives a lower-case login name and the year", () => {
    expect(usernameFromCode(" STD-2026-0001 ")).toBe("std-2026-0001");
    expect(yearOf("2025-12-31")).toBe(2025);
  });
});

describe("csv", () => {
  it("normalises headings", () => {
    expect(normaliseHeader(" Full Name ")).toBe("full_name");
    expect(normaliseHeader("Date-Of-Birth")).toBe("date_of_birth");
  });

  it("reads quoted commas, doubled quotes, line breaks, CRLF and a BOM", () => {
    const text = '\uFEFFname,note\r\n"Khan, Rahim","said ""hi"""\r\n"Two\nlines",x\r\n';
    const out = parseCsv(text);
    expect(out.headers).toEqual(["name", "note"]);
    expect(out.rows[0].values).toEqual({ name: "Khan, Rahim", note: 'said "hi"' });
    expect(out.rows[1].values.name).toBe("Two\nlines");
  });

  it("reports the file line of each row, skipping blank lines", () => {
    const out = parseCsv("a,b\n1,2\n\n3,4\n");
    expect(out.rows.map((r) => r.line)).toEqual([2, 4]);
  });

  it("rejects an empty file, no rows, duplicate headings, unclosed quotes and too many rows", () => {
    expect(() => parseCsv("")).toThrow(CsvError);
    expect(() => parseCsv("a,b\n")).toThrow(/no rows/);
    expect(() => parseCsv("a,a\n1,2")).toThrow(/twice/);
    expect(() => parseCsv('a\n"open')).toThrow(/never closed/);
    const big = "a\n" + Array.from({ length: CSV_MAX_ROWS + 1 }, (_, i) => String(i)).join("\n");
    expect(() => parseCsv(big)).toThrow(/limit/);
  });

  it("rejects a row with extra values", () => {
    expect(() => parseCsv("a,b\n1,2,3")).toThrow(/more values/);
  });

  it("round-trips through toCsvLine", () => {
    const line = toCsvLine(["a,b", 'q"q', "plain"]);
    expect(parseCsv(`x,y,z\n${line}`).rows[0].values).toEqual({ x: "a,b", y: 'q"q', z: "plain" });
  });

  it("reads day-first and ISO dates and rejects impossible ones", () => {
    expect(normaliseImportDate("2015-03-21")).toBe("2015-03-21");
    expect(normaliseImportDate("21/03/2015")).toBe("2015-03-21");
    expect(normaliseImportDate("1-2-2015")).toBe("2015-02-01");
    expect(normaliseImportDate("31/02/2015")).toBeNull();
    expect(normaliseImportDate("soon")).toBeNull();
  });
});

describe("trigram similarity", () => {
  it("is 1 for the same name and ignores case and spacing", () => {
    expect(trigramSimilarity("Rahim Uddin", "  rahim   UDDIN ")).toBe(1);
  });

  it("is high for a small typo and low for different names", () => {
    expect(trigramSimilarity("Mohammad Rahim", "Mohamad Rahim")).toBeGreaterThan(0.6);
    expect(trigramSimilarity("Rahim Uddin", "Fatema Begum")).toBeLessThan(0.2);
  });

  it("is 0 for empty input", () => {
    expect(trigramSimilarity("", "abc")).toBe(0);
  });
});

describe("confirm tokens", () => {
  const secret = "test-secret";
  const now = 1_000_000;

  it("accepts the same user, kind and content", () => {
    const token = issueConfirmToken(secret, "k", "u1", "file", now);
    expect(verifyConfirmToken(secret, token, "k", "u1", "file", now + 1000)).toBe(true);
  });

  it("rejects changed content, another user, another kind or another secret", () => {
    const token = issueConfirmToken(secret, "k", "u1", "file", now);
    expect(verifyConfirmToken(secret, token, "k", "u1", "file2", now)).toBe(false);
    expect(verifyConfirmToken(secret, token, "k", "u2", "file", now)).toBe(false);
    expect(verifyConfirmToken(secret, token, "other", "u1", "file", now)).toBe(false);
    expect(verifyConfirmToken("other-secret", token, "k", "u1", "file", now)).toBe(false);
  });

  it("expires and rejects malformed tokens", () => {
    const token = issueConfirmToken(secret, "k", "u1", "file", now);
    expect(verifyConfirmToken(secret, token, "k", "u1", "file", now + CONFIRM_TOKEN_TTL_MS + 1)).toBe(false);
    expect(verifyConfirmToken(secret, "garbage", "k", "u1", "file", now)).toBe(false);
    expect(verifyConfirmToken(secret, "", "k", "u1", "file", now)).toBe(false);
  });
});

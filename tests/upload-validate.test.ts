import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  buildStorageKey,
  detectFileType,
  sanitizeFileName,
  validateUpload,
} from "@/lib/storage/validate";

const bytes = (...n: number[]) => new Uint8Array(n);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0);
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50);
const PDF = new TextEncoder().encode("%PDF-1.7\n");

describe("file type detection (magic bytes)", () => {
  it("recognises the four allowed types", () => {
    expect(detectFileType(JPEG)).toBe("image/jpeg");
    expect(detectFileType(PNG)).toBe("image/png");
    expect(detectFileType(WEBP)).toBe("image/webp");
    expect(detectFileType(PDF)).toBe("application/pdf");
  });

  it("rejects scripts, HTML, SVG, executables and archives", () => {
    const t = (s: string) => new TextEncoder().encode(s);
    expect(detectFileType(t("<script>alert(1)</script>"))).toBeNull();
    expect(detectFileType(t("<html></html>"))).toBeNull();
    expect(detectFileType(t("<svg></svg>"))).toBeNull();
    expect(detectFileType(bytes(0x4d, 0x5a, 0x90, 0))).toBeNull(); // MZ executable
    expect(detectFileType(bytes(0x50, 0x4b, 0x03, 0x04))).toBeNull(); // zip / office
    expect(detectFileType(bytes())).toBeNull();
  });

  it("does not accept a RIFF file that is not WebP", () => {
    expect(detectFileType(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45))).toBeNull();
  });
});

describe("upload rules", () => {
  it("enforces the 4 MB cap", () => {
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(JPEG);
    expect(validateUpload(big, "student_document").ok).toBe(false);
    const ok = new Uint8Array(MAX_UPLOAD_BYTES);
    ok.set(JPEG);
    expect(validateUpload(ok, "student_document").ok).toBe(true);
  });

  it("rejects empty files", () => {
    expect(validateUpload(bytes(), "other").ok).toBe(false);
  });

  it("photos and school assets must be images", () => {
    expect(validateUpload(PDF, "student_photo").ok).toBe(false);
    expect(validateUpload(PDF, "teacher_photo").ok).toBe(false);
    expect(validateUpload(PDF, "school_asset").ok).toBe(false);
    expect(validateUpload(PDF, "certificate").ok).toBe(true);
    expect(validateUpload(PNG, "student_photo").ok).toBe(true);
  });
});

describe("names and keys", () => {
  it("strips paths and control characters from original names", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("C:\\Users\\x\\evil.pdf")).toBe("evil.pdf");
    expect(sanitizeFileName("a\u0000b\nc.pdf")).toBe("a_b_c.pdf");
    expect(sanitizeFileName("")).toBe("file");
    expect(sanitizeFileName("x".repeat(500)).length).toBeLessThanOrEqual(150);
  });

  it("builds keys as entity/id/uuid.ext and never from user text", () => {
    const key = buildStorageKey("student", "abc-123", "image/webp");
    expect(key).toMatch(/^student\/abc-123\/[0-9a-f-]{36}\.webp$/);
    const evil = buildStorageKey("../x", "a/../b", "application/pdf");
    expect(evil).not.toContain("..");
    expect(evil.split("/")).toHaveLength(3);
  });
});

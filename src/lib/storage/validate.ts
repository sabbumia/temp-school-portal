/**
 * Upload validation (blueprint section 5). Pure functions, no I/O, so they are
 * unit-tested. The declared MIME type and file name are never trusted: the type
 * is decided from the file's own signature bytes.
 */

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

export type DetectedType = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export const EXTENSION: Record<DetectedType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Detects JPEG, PNG, WebP or PDF from magic bytes. Anything else returns null. */
export function detectFileType(bytes: Uint8Array): DetectedType | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    b.length >= 12 &&
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && // RIFF
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50 // WEBP
  ) {
    return "image/webp";
  }
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) {
    return "application/pdf"; // %PDF-
  }
  return null;
}

export type UploadPurpose =
  | "student_photo" | "teacher_photo" | "student_document" | "teacher_document"
  | "certificate" | "admission_document" | "transfer_certificate"
  | "notice_attachment" | "school_asset" | "other";

/** Photos and school assets must be images; documents may be images or PDF. */
export const IMAGE_ONLY_PURPOSES: readonly UploadPurpose[] = [
  "student_photo", "teacher_photo", "school_asset",
];

export type ValidationResult =
  | { ok: true; type: DetectedType }
  | { ok: false; message: string };

export function validateUpload(
  bytes: Uint8Array,
  purpose: UploadPurpose,
  maxBytes = MAX_UPLOAD_BYTES,
): ValidationResult {
  if (bytes.byteLength === 0) return { ok: false, message: "The file is empty." };
  if (bytes.byteLength > maxBytes) {
    return { ok: false, message: `The file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.` };
  }
  const type = detectFileType(bytes);
  if (!type) return { ok: false, message: "Only JPEG, PNG, WebP or PDF files are allowed." };
  if (IMAGE_ONLY_PURPOSES.includes(purpose) && type === "application/pdf") {
    return { ok: false, message: "Please upload an image (JPEG, PNG or WebP)." };
  }
  return { ok: true, type };
}

/** Display-safe original name: no path parts, no control characters, bounded length. */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]+/g, "_").trim();
  return (cleaned || "file").slice(0, 150);
}

/** Storage key: {entity_type}/{entity_id}/{uuid}.{ext}. Never built from user text. */
export function buildStorageKey(entityType: string, entityId: string, type: DetectedType, variant?: string): string {
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");
  const suffix = variant ? `-${safe(variant)}` : "";
  return `${safe(entityType)}/${safe(entityId)}/${crypto.randomUUID()}${suffix}.${EXTENSION[type]}`;
}

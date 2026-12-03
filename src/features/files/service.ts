import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { uploadedFiles } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { writeAudit, type AuditContext } from "@/lib/audit";
import { processImage, sanitiseImage } from "@/lib/storage/image";
import { getPrivateStorage } from "@/lib/storage/adapter";
import {
  buildStorageKey,
  sanitizeFileName,
  validateUpload,
  type UploadPurpose,
} from "@/lib/storage/validate";

export const PURGE_AFTER_DAYS = 30;

export interface StoredFile {
  id: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Validates, sanitises and stores one upload, and records it in uploaded_files.
 * Runs inside the caller's transaction. If the database write fails after the
 * object was stored, the object is removed so nothing is orphaned.
 *
 * - Images are re-encoded to WebP (EXIF stripped). Photos also get a thumbnail.
 * - PDFs are stored as-is after the signature check (never executed or rendered by us).
 */
export async function storeUpload(
  tx: Tx,
  ctx: AuditContext,
  input: {
    bytes: Uint8Array;
    originalName: string;
    purpose: UploadPurpose;
    entityType: string;
    entityId: string;
    visibility?: "private" | "student_visible" | "public";
  },
): Promise<StoredFile> {
  const checked = validateUpload(input.bytes, input.purpose);
  if (!checked.ok) throw new AppError("VALIDATION", checked.message, { file: [checked.message] });

  const { adapter, bucket } = getPrivateStorage();
  const original = Buffer.from(input.bytes);
  const isPhoto = input.purpose === "student_photo" || input.purpose === "teacher_photo";
  const written: string[] = [];

  try {
    let main: Buffer;
    let mime: string;
    let type = checked.type;

    if (checked.type === "application/pdf") {
      main = original;
      mime = "application/pdf";
    } else {
      try {
        main = isPhoto ? (await processImage(original)).profile : await sanitiseImage(original);
      } catch {
        throw new AppError("VALIDATION", "That image could not be read. Try another file.", {
          file: ["That image could not be read."],
        });
      }
      mime = "image/webp";
      type = "image/webp";
    }

    const key = buildStorageKey(input.entityType, input.entityId, type);
    await adapter.put({ key, body: main, contentType: mime });
    written.push(key);

    if (isPhoto) {
      const { thumb } = await processImage(original);
      const thumbKey = key.replace(/\.webp$/, "-thumb.webp");
      await adapter.put({ key: thumbKey, body: thumb, contentType: "image/webp" });
      written.push(thumbKey);
    }

    const [row] = await tx
      .insert(uploadedFiles)
      .values({
        bucket,
        storageKey: key,
        originalName: sanitizeFileName(input.originalName),
        mimeType: mime,
        sizeBytes: main.byteLength,
        sha256: createHash("sha256").update(main).digest("hex"),
        purpose: input.purpose,
        visibility: input.visibility ?? "private",
        uploadedBy: ctx.actor.userId,
      })
      .returning({ id: uploadedFiles.id });

    await writeAudit(tx, ctx, {
      action: "file.upload",
      module: "files",
      recordType: "uploaded_file",
      recordId: row.id,
      summary: `Uploaded ${input.purpose} (${mime}, ${main.byteLength} bytes)`,
      metadata: { purpose: input.purpose, mime, size: main.byteLength, entityType: input.entityType },
    });

    return { id: row.id, storageKey: key, mimeType: mime, sizeBytes: main.byteLength };
  } catch (error) {
    // Best effort cleanup so a failed request leaves no orphan objects behind.
    await Promise.allSettled(written.map((k) => adapter.delete(k)));
    throw error;
  }
}

/** Soft delete: the object stays for 30 days (undo window), then a cron purges it. */
export async function markFileDeleted(tx: Tx, ctx: AuditContext, fileId: string): Promise<void> {
  const purgeAfter = new Date(Date.now() + PURGE_AFTER_DAYS * 86_400_000);
  const [row] = await tx
    .update(uploadedFiles)
    .set({ status: "deleted", deletedAt: new Date(), deletedBy: ctx.actor.userId, purgeAfter })
    .where(eq(uploadedFiles.id, fileId))
    .returning({ id: uploadedFiles.id, purpose: uploadedFiles.purpose });
  if (!row) throw new AppError("NOT_FOUND", "File not found.");
  await writeAudit(tx, ctx, {
    action: "file.delete",
    module: "files",
    recordType: "uploaded_file",
    recordId: row.id,
    summary: `Deleted ${row.purpose} file (purge after ${purgeAfter.toISOString().slice(0, 10)})`,
  });
}

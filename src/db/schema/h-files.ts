import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  char,
  check,
  index,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./a-identity";
import { pk, timestamps, tstz } from "./_helpers";

/* ------------------------------------------------------------------ */
/* Group H: files                                                      */
/* ------------------------------------------------------------------ */

export const FILE_PURPOSES = [
  "student_photo",
  "teacher_photo",
  "student_document",
  "teacher_document",
  "certificate",
  "admission_document",
  "transfer_certificate",
  "notice_attachment",
  "school_asset",
  "other",
] as const;
export const FILE_VISIBILITIES = ["private", "student_visible", "public"] as const;
export const FILE_STATUSES = ["active", "replaced", "deleted", "purged"] as const;

const inList = (values: readonly string[]) =>
  sql.raw(values.map((v) => `'${v}'`).join(", "));

export const uploadedFiles = pgTable(
  "uploaded_files",
  {
    id: pk(),
    storageProvider: text("storage_provider").notNull().default("neon"),
    bucket: text("bucket").notNull(),
    storageKey: text("storage_key").notNull(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    sha256: char("sha256", { length: 64 }).notNull(),
    purpose: text("purpose").notNull(),
    visibility: text("visibility").notNull().default("private"),
    status: text("status").notNull().default("active"),
    replacedByFileId: uuid("replaced_by_file_id").references(
      (): AnyPgColumn => uploadedFiles.id,
      { onDelete: "restrict" },
    ),
    uploadedBy: uuid("uploaded_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    deletedAt: tstz("deleted_at"),
    deletedBy: uuid("deleted_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    purgeAfter: tstz("purge_after"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("uploaded_files_bucket_key_unique").on(t.bucket, t.storageKey),
    index("uploaded_files_status_purge_idx").on(t.status, t.purgeAfter),
    index("uploaded_files_sha256_idx").on(t.sha256),
    index("uploaded_files_purpose_idx").on(t.purpose),
    check("uploaded_files_size_check", sql`${t.sizeBytes} > 0`),
    check(
      "uploaded_files_purpose_check",
      sql`${t.purpose} in (${inList(FILE_PURPOSES)})`,
    ),
    check(
      "uploaded_files_visibility_check",
      sql`${t.visibility} in (${inList(FILE_VISIBILITIES)})`,
    ),
    check(
      "uploaded_files_status_check",
      sql`${t.status} in (${inList(FILE_STATUSES)})`,
    ),
  ],
);

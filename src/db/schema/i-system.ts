import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { inet, pk, softDelete, timestamps, tstz } from "./_helpers";
import { users } from "./a-identity";
import { students, teachers } from "./b-people";
import { uniqueIndex } from "drizzle-orm/pg-core";
import { uploadedFiles } from "./h-files";

/* ------------------------------------------------------------------ */
/* Group I: documents, school profile, settings, numbering, audit      */
/* ------------------------------------------------------------------ */

export const documents = pgTable(
  "documents",
  {
    id: pk(),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "restrict",
    }),
    teacherId: uuid("teacher_id").references(() => teachers.id, {
      onDelete: "restrict",
    }),
    category: text("category").notNull(),
    title: text("title").notNull(),
    fileId: uuid("file_id")
      .notNull()
      .references(() => uploadedFiles.id, { onDelete: "restrict" }),
    issuedOn: date("issued_on", { mode: "string" }),
    expiresOn: date("expires_on", { mode: "string" }),
    visibleToStudent: boolean("visible_to_student").notNull().default(false),
    notes: text("notes"),
    uploadedBy: uuid("uploaded_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...softDelete,
    ...timestamps,
  },
  (t) => [
    uniqueIndex("documents_file_unique").on(t.fileId),
    index("documents_student_idx").on(t.studentId),
    index("documents_teacher_idx").on(t.teacherId),
    index("documents_category_idx").on(t.category),
    check(
      "documents_one_owner_check",
      sql`(${t.studentId} is not null and ${t.teacherId} is null) or (${t.studentId} is null and ${t.teacherId} is not null)`,
    ),
    check(
      "documents_category_check",
      sql`${t.category} in ('birth_certificate', 'transfer_certificate', 'admission_form', 'vaccination', 'academic_certificate', 'id_proof', 'contract', 'other')`,
    ),
  ],
);

/** Single row (id is always 1): used on report cards, receipts and the public site. */
export const schoolProfile = pgTable(
  "school_profile",
  {
    id: smallint("id").primaryKey().default(1),
    name: text("name").notNull(),
    nameBn: text("name_bn"),
    address: text("address"),
    phone: text("phone"),
    email: text("email"),
    website: text("website"),
    eiin: text("eiin"),
    establishedYear: integer("established_year"),
    motto: text("motto"),
    logoFileId: uuid("logo_file_id").references(() => uploadedFiles.id, {
      onDelete: "restrict",
    }),
    socialLinks: jsonb("social_links").$type<Record<string, string>>(),
    ...timestamps,
  },
  (t) => [check("school_profile_single_row_check", sql`${t.id} = 1`)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  description: text("description"),
  updatedBy: uuid("updated_by").references(() => users.id, {
    onDelete: "set null",
  }),
  updatedAt: tstz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Gap-free, race-safe counters: insert ... on conflict do update ... returning. */
export const numberSequences = pgTable("number_sequences", {
  key: text("key").primaryKey(),
  lastValue: bigint("last_value", { mode: "number" }).notNull().default(0),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
});

/**
 * Append-only audit trail. UPDATE/DELETE are blocked by a trigger and by
 * revoked privileges (see the custom SQL migration). Rows are hash-chained.
 */
export const activityLogs = pgTable(
  "activity_logs",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    occurredAt: tstz("occurred_at").notNull().defaultNow(),
    actorUserId: uuid("actor_user_id"),
    actorUsername: text("actor_username"),
    actorRole: text("actor_role"),
    action: text("action").notNull(),
    module: text("module").notNull(),
    recordType: text("record_type"),
    recordId: text("record_id"),
    summary: text("summary"),
    oldData: jsonb("old_data").$type<unknown>(),
    newData: jsonb("new_data").$type<unknown>(),
    ipAddress: inet("ip_address"),
    userAgent: text("user_agent"),
    requestId: text("request_id"),
    sessionId: uuid("session_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    prevHash: text("prev_hash"),
    // Both hashes are computed by the BEFORE INSERT trigger; the app never sets them.
    rowHash: text("row_hash").notNull().default(""),
  },
  (t) => [
    index("activity_logs_occurred_idx").on(t.occurredAt.desc()),
    index("activity_logs_actor_idx").on(t.actorUserId, t.occurredAt.desc()),
    index("activity_logs_module_action_idx").on(t.module, t.action),
    index("activity_logs_record_idx").on(t.recordType, t.recordId),
  ],
);

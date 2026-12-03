import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { pk, softDelete, timestamps, tstz } from "./_helpers";
import { users } from "./a-identity";
import { students, teachers } from "./b-people";
import { classes, sections } from "./c-academic";
import { paymentMethods } from "./e-fees";
import { uploadedFiles } from "./h-files";

/* ------------------------------------------------------------------ */
/* Group F: expenses, notices and notifications                        */
/* ------------------------------------------------------------------ */

export const expenses = pgTable(
  "expenses",
  {
    id: pk(),
    expenseDate: date("expense_date", { mode: "string" }).notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    methodId: uuid("method_id").references(() => paymentMethods.id, {
      onDelete: "restrict",
    }),
    paidTo: text("paid_to"),
    receiptFileId: uuid("receipt_file_id").references(() => uploadedFiles.id, {
      onDelete: "restrict",
    }),
    recordedBy: uuid("recorded_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    status: text("status").notNull().default("active"),
    ...softDelete,
    ...timestamps,
  },
  (t) => [
    index("expenses_date_idx").on(t.expenseDate),
    check("expenses_amount_check", sql`${t.amount} > 0`),
    check("expenses_status_check", sql`${t.status} in ('active', 'voided')`),
  ],
);

export const notices = pgTable(
  "notices",
  {
    id: pk(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    noticeType: text("notice_type").notNull().default("general"),
    status: text("status").notNull().default("draft"),
    publishAt: tstz("publish_at"),
    expiresAt: tstz("expires_at"),
    isPinned: boolean("is_pinned").notNull().default(false),
    showOnPublicSite: boolean("show_on_public_site").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    publishedBy: uuid("published_by").references(() => users.id, {
      onDelete: "restrict",
    }),
    ...softDelete,
    ...timestamps,
  },
  (t) => [
    index("notices_status_publish_idx").on(t.status, t.publishAt.desc()),
    index("notices_expires_idx").on(t.expiresAt),
    check(
      "notices_type_check",
      sql`${t.noticeType} in ('general', 'urgent', 'exam', 'event', 'fee', 'holiday')`,
    ),
    check(
      "notices_status_check",
      sql`${t.status} in ('draft', 'published', 'archived')`,
    ),
  ],
);

export const noticeTargets = pgTable(
  "notice_targets",
  {
    id: pk(),
    noticeId: uuid("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    audience: text("audience").notNull(),
    classId: uuid("class_id").references(() => classes.id, {
      onDelete: "restrict",
    }),
    sectionId: uuid("section_id").references(() => sections.id, {
      onDelete: "restrict",
    }),
    teacherId: uuid("teacher_id").references(() => teachers.id, {
      onDelete: "restrict",
    }),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "restrict",
    }),
    ...timestamps,
  },
  (t) => [
    index("notice_targets_notice_idx").on(t.noticeId),
    index("notice_targets_class_idx").on(t.classId),
    index("notice_targets_section_idx").on(t.sectionId),
    check("notice_targets_audience_check", sql`${t.audience} in ('student', 'teacher')`),
    check(
      "notice_targets_section_needs_class_check",
      sql`${t.sectionId} is null or ${t.classId} is not null`,
    ),
    check(
      "notice_targets_teacher_check",
      sql`${t.teacherId} is null or ${t.audience} = 'teacher'`,
    ),
    check(
      "notice_targets_student_check",
      sql`${t.studentId} is null or ${t.audience} = 'student'`,
    ),
  ],
);

export const noticeAttachments = pgTable(
  "notice_attachments",
  {
    noticeId: uuid("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    fileId: uuid("file_id")
      .notNull()
      .references(() => uploadedFiles.id, { onDelete: "restrict" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.noticeId, t.fileId] })],
);

export const noticeReads = pgTable(
  "notice_reads",
  {
    noticeId: uuid("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    readAt: tstz("read_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.noticeId, t.userId] })],
);

export const notifications = pgTable(
  "notifications",
  {
    id: pk(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    linkPath: text("link_path"),
    data: jsonb("data").$type<Record<string, unknown>>(),
    readAt: tstz("read_at"),
    ...timestamps,
  },
  (t) => [
    index("notifications_inbox_idx").on(t.userId, t.readAt, t.createdAt.desc()),
    check(
      "notifications_type_check",
      sql`${t.type} in ('notice', 'absence', 'result', 'fee_due', 'payment', 'system')`,
    ),
  ],
);

export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: pk(),
    notificationId: uuid("notification_id").references(() => notifications.id, {
      onDelete: "set null",
    }),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "restrict",
    }),
    channel: text("channel").notNull(),
    recipient: text("recipient").notNull(),
    templateKey: text("template_key").notNull(),
    status: text("status").notNull().default("queued"),
    providerMessageId: text("provider_message_id"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    queuedAt: tstz("queued_at").notNull().defaultNow(),
    sentAt: tstz("sent_at"),
    ...timestamps,
  },
  (t) => [
    index("notification_deliveries_status_idx").on(t.status, t.queuedAt),
    check(
      "notification_deliveries_channel_check",
      sql`${t.channel} in ('email', 'sms', 'whatsapp')`,
    ),
    check(
      "notification_deliveries_status_check",
      sql`${t.status} in ('queued', 'sent', 'failed', 'skipped')`,
    ),
  ],
);


import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgTable,
  smallint,
  text,
  time,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { pk, timestamps } from "./_helpers";
import { teachers } from "./b-people";
import { academicSessions, sections, subjects } from "./c-academic";

/* ------------------------------------------------------------------ */
/* Group G: timetable                                                  */
/* ------------------------------------------------------------------ */

export const timetablePeriods = pgTable(
  "timetable_periods",
  {
    id: pk(),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("lesson"),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    sortOrder: integer("sort_order").notNull().unique(),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    check("timetable_periods_time_check", sql`${t.endTime} > ${t.startTime}`),
    check("timetable_periods_kind_check", sql`${t.kind} in ('lesson', 'break')`),
  ],
);

export const timetableEntries = pgTable(
  "timetable_entries",
  {
    id: pk(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => academicSessions.id, { onDelete: "restrict" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "restrict" }),
    dayOfWeek: smallint("day_of_week").notNull(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => timetablePeriods.id, { onDelete: "restrict" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "restrict" }),
    room: text("room"),
    ...timestamps,
  },
  (t) => [
    // A section has one lesson per slot.
    unique("timetable_entries_section_slot_unique").on(
      t.sectionId,
      t.dayOfWeek,
      t.periodId,
    ),
    // A teacher cannot be in two places: enforced by the database.
    unique("timetable_entries_teacher_slot_unique").on(
      t.sessionId,
      t.teacherId,
      t.dayOfWeek,
      t.periodId,
    ),
    check(
      "timetable_entries_day_check",
      sql`${t.dayOfWeek} between 1 and 7`,
    ),
  ],
);

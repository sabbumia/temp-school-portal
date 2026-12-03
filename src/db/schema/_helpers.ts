import { customType, timestamp, uuid } from "drizzle-orm/pg-core";

/** Case-insensitive text (needs the citext extension, created in migration 0000). */
export const citext = customType<{ data: string }>({
  dataType() {
    return "citext";
  },
});

/** IP address column (Postgres inet), exchanged with the app as a string. */
export const inet = customType<{ data: string }>({
  dataType() {
    return "inet";
  },
});

/** Primary key: uuid with gen_random_uuid() default. */
export const pk = () => uuid("id").primaryKey().defaultRandom();

/** timestamptz helper, always stored in UTC and returned as Date. */
export const tstz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });

/** created_at / updated_at on every table unless the blueprint says [no ts]. */
export const timestamps = {
  createdAt: tstz("created_at").notNull().defaultNow(),
  updatedAt: tstz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** created_at only, for append-only tables (no updated_at). */
export const createdOnly = {
  createdAt: tstz("created_at").notNull().defaultNow(),
};

/** Soft delete columns for tables marked with the delete flag in the blueprint. */
export const softDelete = {
  deletedAt: tstz("deleted_at"),
  deletedBy: uuid("deleted_by"),
};

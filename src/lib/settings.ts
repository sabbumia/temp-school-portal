import "server-only";
import { cache } from "react";
import { eq, inArray } from "drizzle-orm";
import { db, type DbOrTx } from "@/db/client";
import { settings } from "@/db/schema";
import { SETTING_DEFS, SETTING_KEYS, type SettingKey, type SettingValue } from "@/lib/setting-defs";

/**
 * Reads of the typed settings registry (definitions live in setting-defs.ts).
 * A missing or corrupt row falls back to the default, never to a crash.
 */

export { SETTING_DEFS, SETTING_KEYS, isSettingKey } from "@/lib/setting-defs";
export type { SettingKey, SettingValue } from "@/lib/setting-defs";

function parse<K extends SettingKey>(key: K, raw: unknown): SettingValue<K> {
  const def = SETTING_DEFS[key];
  const result = def.schema.safeParse(raw);
  return (result.success ? result.data : def.default) as SettingValue<K>;
}

/** All settings, validated, with defaults for missing or corrupt rows. Cached per request. */
export const getAllSettings = cache(async (): Promise<{ [K in SettingKey]: SettingValue<K> }> => {
  const rows = await db.select({ key: settings.key, value: settings.value }).from(settings);
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const out: Record<string, unknown> = {};
  for (const key of SETTING_KEYS) {
    out[key] = byKey.has(key) ? parse(key, byKey.get(key)) : SETTING_DEFS[key].default;
  }
  return out as { [K in SettingKey]: SettingValue<K> };
});

export async function getSetting<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
  const all = await getAllSettings();
  return all[key];
}

/** Reads inside a transaction (used by actions that must see the freshest value). */
export async function getSettingTx<K extends SettingKey>(tx: DbOrTx, key: K): Promise<SettingValue<K>> {
  const [row] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, key));
  return row ? parse(key, row.value) : (SETTING_DEFS[key].default as SettingValue<K>);
}

export async function getSettingsTx(tx: DbOrTx, keys: SettingKey[]) {
  const rows = await tx
    .select({ key: settings.key, value: settings.value })
    .from(settings)
    .where(inArray(settings.key, keys));
  return new Map(rows.map((r) => [r.key, r.value]));
}

export async function getTimezone(): Promise<string> {
  return getSetting("school.timezone");
}

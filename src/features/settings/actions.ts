"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { schoolProfile, settings } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { diffFields } from "@/lib/audit";
import { secureAction } from "@/lib/secure-action";
import { SETTING_DEFS, getSettingTx, isSettingKey } from "@/lib/settings";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable();

export const saveSchoolProfileAction = secureAction("settings.save_school_profile", {
  permission: "settings.manage",
  rateLimitPerMinute: 20,
  schema: z.object({
    name: z.string().trim().min(2, "Enter the school name").max(150),
    nameBn: optionalText(150),
    address: optionalText(300),
    phone: optionalText(40),
    email: z.union([z.literal(""), z.email("Enter a valid email")]).transform((v) => (v === "" ? null : v)),
    website: optionalText(200),
    eiin: optionalText(30),
    establishedYear: z
      .union([z.literal(""), z.coerce.number().int().min(1800).max(2100)])
      .transform((v) => (v === "" ? null : v)),
    motto: optionalText(200),
  }),
  handler: async (input, { tx, audit }) => {
    const [before] = await tx.select().from(schoolProfile).where(eq(schoolProfile.id, 1));
    const values = { ...input };
    if (before) {
      await tx.update(schoolProfile).set(values).where(eq(schoolProfile.id, 1));
    } else {
      await tx.insert(schoolProfile).values({ id: 1, ...values });
    }
    const change = diffFields(
      before ? { ...before } : {},
      { ...(before ?? {}), ...values },
    );
    await audit({
      action: "settings.school_profile_save",
      module: "settings",
      recordType: "school_profile",
      recordId: "1",
      summary: "School profile saved",
      oldData: change.before,
      newData: change.after,
    });
    revalidatePath("/admin/settings");
    return { saved: true };
  },
});

export const saveSettingAction = secureAction("settings.save_setting", {
  permission: "settings.manage",
  rateLimitPerMinute: 60,
  schema: z.object({ key: z.string().max(80), value: z.unknown() }),
  handler: async (input, { user, tx, audit }) => {
    if (!isSettingKey(input.key)) throw new AppError("VALIDATION", "Unknown setting.");
    const def = SETTING_DEFS[input.key];
    if (!def.editable) throw new AppError("INVALID_STATE", "This setting is fixed by the security policy.");

    const parsed = def.schema.safeParse(input.value);
    if (!parsed.success) {
      throw new AppError("VALIDATION", `Invalid value for "${def.label}".`, { value: [parsed.error.issues[0]?.message ?? "Invalid value"] });
    }
    const previous = await getSettingTx(tx, input.key);
    await tx
      .insert(settings)
      .values({ key: input.key, value: parsed.data, description: def.help, updatedBy: user.id })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: parsed.data, updatedBy: user.id },
      });
    await audit({
      action: "settings.update",
      module: "settings",
      recordType: "setting",
      recordId: input.key,
      summary: `Setting "${input.key}" changed`,
      oldData: { value: previous },
      newData: { value: parsed.data },
    });
    revalidatePath("/admin/settings");
    revalidatePath("/", "layout");
    return { key: input.key };
  },
});

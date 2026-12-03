"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { secureAction } from "@/lib/secure-action";
import { schoolProfile } from "@/db/schema";

const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(200),
  nameBn: z.string().max(200).optional(),
  address: z.string().max(500).optional(),
  phone: z.string().max(30).optional(),
  email: z.string().max(100).optional(),
  website: z.string().max(200).optional(),
  eiin: z.string().max(20).optional(),
  establishedYear: z.number().int().nullable().optional(),
  motto: z.string().max(200).optional(),
});

export const updateSchoolProfileAction = secureAction("school.update_profile", {
  permission: "settings.manage",
  rateLimitPerMinute: 10,
  schema: updateProfileSchema,
  handler: async (input, { tx, audit }) => {
    await tx.insert(schoolProfile).values({ id: 1, ...input }).onConflictDoUpdate({ target: [schoolProfile.id], set: input });
    await audit({ action: "school_profile.update", module: "settings", recordType: "school_profile", summary: "Updated school profile" });
    revalidatePath("/admin/school-profile");
    return { ok: true };
  },
});

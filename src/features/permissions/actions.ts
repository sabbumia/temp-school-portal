"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { secureAction } from "@/lib/secure-action";
import { clearUserOverride, resetRoleDefaults, setRoleDefaults, setUserOverride } from "./service";

const role = z.enum(["teacher", "student"]);
const reason = z.string().trim().min(5, "Give a reason (at least 5 characters)").max(500);

export const updateRoleDefaultsAction = secureAction("permissions.update_role_defaults", {
  permission: "permissions.manage",
  rateLimitPerMinute: 20,
  schema: z.object({
    role,
    permissions: z.array(z.string().max(60)).max(200),
    reason,
  }),
  handler: async (input, { tx, audit }) => {
    const { added, removed } = await setRoleDefaults(tx, input.role, input.permissions);
    await audit({
      action: "permissions.role_defaults_update",
      module: "permissions",
      recordType: "role",
      recordId: input.role,
      summary: `${input.role} defaults changed: +${added.length} / -${removed.length}`,
      oldData: { removed },
      newData: { added },
      metadata: { reason: input.reason },
    });
    revalidatePath("/admin/permissions");
    return { added, removed };
  },
});

export const resetRoleDefaultsAction = secureAction("permissions.reset_role_defaults", {
  permission: "permissions.manage",
  rateLimitPerMinute: 10,
  schema: z.object({ role, reason }),
  handler: async (input, { tx, audit }) => {
    const { added, removed } = await resetRoleDefaults(tx, input.role);
    await audit({
      action: "permissions.role_defaults_reset",
      module: "permissions",
      recordType: "role",
      recordId: input.role,
      summary: `${input.role} defaults reset to the shipped set`,
      oldData: { removed },
      newData: { added },
      metadata: { reason: input.reason },
    });
    revalidatePath("/admin/permissions");
    return { added, removed };
  },
});

export const setUserOverrideAction = secureAction("permissions.set_override", {
  permission: "permissions.manage",
  rateLimitPerMinute: 30,
  schema: z.object({
    userId: z.uuid(),
    permission: z.string().max(60),
    effect: z.enum(["grant", "deny"]),
    reason,
  }),
  handler: async (input, { user, tx, audit }) => {
    const { target, key, previous } = await setUserOverride(tx, { ...input, grantedBy: user.id });
    await audit({
      action: "permissions.override_set",
      module: "permissions",
      recordType: "user",
      recordId: target.id,
      summary: `${input.effect === "grant" ? "Granted" : "Denied"} ${key} for "${target.username}"`,
      oldData: { effect: previous },
      newData: { permission: key, effect: input.effect },
      metadata: { reason: input.reason },
    });
    revalidatePath(`/admin/permissions/${target.id}`);
    return { permission: key, effect: input.effect };
  },
});

export const clearUserOverrideAction = secureAction("permissions.clear_override", {
  permission: "permissions.manage",
  rateLimitPerMinute: 30,
  schema: z.object({ userId: z.uuid(), permission: z.string().max(60), reason }),
  handler: async (input, { tx, audit }) => {
    const { target, key, previous } = await clearUserOverride(tx, input);
    await audit({
      action: "permissions.override_clear",
      module: "permissions",
      recordType: "user",
      recordId: target.id,
      summary: `Override ${key} removed for "${target.username}"`,
      oldData: { permission: key, effect: previous },
      metadata: { reason: input.reason },
    });
    revalidatePath(`/admin/permissions/${target.id}`);
    return { permission: key };
  },
});

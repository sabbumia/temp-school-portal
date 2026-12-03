"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { secureAction } from "@/lib/secure-action";
import { createAccount, reactivateUser, resetPassword, suspendUser } from "./service";

const reason = z.string().trim().min(5, "Give a reason (at least 5 characters)").max(500);
const userId = z.uuid();

/** Create another Admin. Student and teacher accounts are created with their records. */
export const createAdminAction = secureAction("users.create_admin", {
  permission: "users.manage",
  rateLimitPerMinute: 10,
  schema: z.object({
    name: z.string().trim().min(2, "Enter the full name").max(120),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9._-]{3,40}$/, "Use 3-40 letters, digits, dot, dash or underscore"),
    email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
  }),
  handler: async (input, { user, tx, audit }) => {
    const created = await createAccount(tx, {
      name: input.name,
      username: input.username,
      role: "admin",
      email: input.email || null,
      createdBy: user.id,
    });
    await audit({
      action: "user.create",
      module: "users",
      recordType: "user",
      recordId: created.id,
      summary: `Admin account "${created.username}" created`,
      newData: { username: created.username, role: "admin", mustChangePassword: true },
    });
    revalidatePath("/admin/users");
    return { id: created.id, username: created.username, temporaryPassword: created.temporaryPassword };
  },
});

export const resetPasswordAction = secureAction("users.reset_password", {
  permission: "users.manage",
  rateLimitPerMinute: 10,
  schema: z.object({ userId, reason }),
  handler: async (input, { tx, audit }) => {
    const { target, temporaryPassword } = await resetPassword(tx, input.userId);
    await audit({
      action: "user.password_reset",
      module: "users",
      recordType: "user",
      recordId: target.id,
      summary: `Password reset for "${target.username}"; all sessions ended`,
      metadata: { reason: input.reason },
    });
    revalidatePath(`/admin/users/${target.id}`);
    return { username: target.username, temporaryPassword };
  },
});

export const suspendUserAction = secureAction("users.suspend", {
  permission: "users.manage",
  rateLimitPerMinute: 20,
  schema: z.object({ userId, reason }),
  handler: async (input, { user, tx, audit }) => {
    const target = await suspendUser(tx, input.userId, user.id);
    await audit({
      action: "user.suspend",
      module: "users",
      recordType: "user",
      recordId: target.id,
      summary: `Account "${target.username}" suspended`,
      oldData: { status: target.status },
      newData: { status: "suspended" },
      metadata: { reason: input.reason },
    });
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${target.id}`);
    return { username: target.username };
  },
});

export const reactivateUserAction = secureAction("users.reactivate", {
  permission: "users.manage",
  rateLimitPerMinute: 20,
  schema: z.object({ userId, reason }),
  handler: async (input, { tx, audit }) => {
    const target = await reactivateUser(tx, input.userId);
    await audit({
      action: "user.reactivate",
      module: "users",
      recordType: "user",
      recordId: target.id,
      summary: `Account "${target.username}" reactivated`,
      oldData: { status: target.status },
      newData: { status: "active" },
      metadata: { reason: input.reason },
    });
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${target.id}`);
    return { username: target.username };
  },
});

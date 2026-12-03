"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { users } from "@/db/schema";
import { AppError, fail, ok, type ActionResult } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { loginWithPassword } from "@/lib/login-service";
import { checkPassword, MAX_LENGTH } from "@/lib/password-policy";
import { secureAction } from "@/lib/secure-action";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username").max(60),
  password: z.string().min(1, "Enter your password").max(MAX_LENGTH),
  sharedComputer: z.boolean().default(false),
});

/**
 * Sign-in is the one Server Action that cannot use secureAction (there is no
 * session yet). It has its own brute-force protection and audit in login-service.
 */
export async function loginAction(
  input: z.input<typeof loginSchema>,
): Promise<ActionResult<{ mustChangePassword: boolean }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", "Enter your username and password.", z.flattenError(parsed.error).fieldErrors as Record<string, string[]>);
  }
  const outcome = await loginWithPassword(parsed.data);
  if (!outcome.ok) return fail("UNAUTHENTICATED", outcome.message);
  return ok({ mustChangePassword: outcome.mustChangePassword });
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(MAX_LENGTH),
    newPassword: z.string().max(MAX_LENGTH),
    confirmPassword: z.string().max(MAX_LENGTH),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from the current one",
  });

export const changePasswordAction = secureAction("auth.change_password", {
  permission: null,
  allowPasswordChangePending: true,
  rateLimitPerMinute: 10,
  schema: changePasswordSchema,
  handler: async (input, { user, tx, audit }) => {
    const problem = checkPassword(
      input.newPassword,
      user.role === "student" ? "student" : "staff",
      user.username,
    );
    if (problem) throw new AppError("VALIDATION", problem, { newPassword: [problem] });

    try {
      // Verifies the current password and signs out every OTHER session.
      await auth.api.changePassword({
        body: {
          currentPassword: input.currentPassword,
          newPassword: input.newPassword,
          revokeOtherSessions: true,
        },
        headers: await headers(),
      });
    } catch {
      throw new AppError("VALIDATION", "Your current password is incorrect.", {
        currentPassword: ["Your current password is incorrect."],
      });
    }

    await tx
      .update(users)
      .set({ mustChangePassword: false, passwordChangedAt: new Date() })
      .where(eq(users.id, user.id));

    await audit({
      action: "auth.password_changed",
      module: "auth",
      recordType: "user",
      recordId: user.id,
      summary: `${user.username} changed their password`,
    });
    return { role: user.role };
  },
});

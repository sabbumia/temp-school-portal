"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { sessions, teachers } from "@/db/schema";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";

/** Ends every sign-in of the current user except the one making the request. */
export const signOutOtherDevicesAction = secureAction("account.sign_out_others", {
  permission: null,
  rateLimitPerMinute: 10,
  schema: z.object({}),
  handler: async (_input, { user, tx, audit }) => {
    const removed = await tx
      .delete(sessions)
      .where(and(eq(sessions.userId, user.id), ne(sessions.id, user.sessionId)))
      .returning({ id: sessions.id });
    await audit({
      action: "auth.sign_out_others",
      module: "auth",
      recordType: "user",
      recordId: user.id,
      summary: `${user.username} signed out ${removed.length} other device(s)`,
    });
    revalidatePath("/account");
    return { count: removed.length };
  },
});

/**
 * Teachers may update their own phone number (blueprint 4.2, profile.update_limited).
 * The teacher record is found from the session user, never from the request.
 * Students cannot change contact details (blueprint 4.5).
 */
export const updateOwnPhoneAction = secureAction("account.update_phone", {
  permission: "profile.update_limited",
  rateLimitPerMinute: 10,
  schema: z.object({
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9][0-9\s-]{6,19}$/, "Enter a valid phone number"),
  }),
  handler: async (input, { user, tx, audit }) => {
    if (user.role !== "teacher") {
      throw new AppError("FORBIDDEN", "Only teachers can change their phone number here.");
    }
    const [before] = await tx
      .select({ id: teachers.id, phone: teachers.phone })
      .from(teachers)
      .where(and(eq(teachers.userId, user.id), isNull(teachers.deletedAt)))
      .for("update");
    if (!before) throw new AppError("NOT_FOUND", "Your teacher record is not linked yet.");

    await tx.update(teachers).set({ phone: input.phone }).where(eq(teachers.id, before.id));
    await audit({
      action: "teacher.update_phone",
      module: "teachers",
      recordType: "teacher",
      recordId: before.id,
      summary: `${user.username} updated their phone number`,
      oldData: { phone: before.phone },
      newData: { phone: input.phone },
    });
    revalidatePath("/account");
    return { phone: input.phone };
  },
});

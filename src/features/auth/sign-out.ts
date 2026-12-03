"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { auth } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/current-user";
import { getRequestInfo } from "@/lib/request-context";

/** Signs the user out of this device and records it in the audit log. */
export async function signOutAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) {
    const info = await getRequestInfo();
    await writeAudit(
      db,
      {
        actor: { userId: user.id, username: user.username, role: user.role },
        ipAddress: info.ipAddress,
        userAgent: info.userAgent,
        requestId: info.requestId,
        sessionId: user.sessionId,
      },
      { action: "auth.logout", module: "auth", recordType: "user", recordId: user.id, summary: `${user.username} signed out` },
    );
  }
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

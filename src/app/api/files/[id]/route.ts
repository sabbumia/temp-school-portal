import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { uploadedFiles } from "@/db/schema";
import { canReadFile } from "@/features/files/access";
import { writeAudit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/current-user";
import { getRequestInfo } from "@/lib/request-context";
import { getPrivateStorage } from "@/lib/storage/adapter";

/**
 * GET /api/files/{id}[?variant=thumb]
 * The only way a browser reads a stored file. Access is decided per request;
 * the response is a short-lived signed link, so the bucket stays private and the
 * file's real location is never exposed. Unknown id and "not allowed" both
 * return 404, so ids cannot be probed.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 });

  const user = await getCurrentUser();
  if (user?.mustChangePassword) return new NextResponse("Not found", { status: 404 });

  const [file] = await db.select().from(uploadedFiles).where(eq(uploadedFiles.id, id)).limit(1);
  if (!file || !(await canReadFile(user, file))) {
    return new NextResponse("Not found", { status: 404 });
  }

  const wantThumb = new URL(request.url).searchParams.get("variant") === "thumb";
  const key = wantThumb && file.storageKey.endsWith(".webp")
    ? file.storageKey.replace(/\.webp$/, "-thumb.webp")
    : file.storageKey;

  const { adapter } = getPrivateStorage();
  const isImage = file.mimeType.startsWith("image/");
  const url = await adapter.signedUrl(key, {
    expiresInSec: 60,
    downloadName: isImage ? undefined : file.originalName,
  });

  // Audit private document reads only (not photos), as the blueprint specifies.
  if (user && !["student_photo", "teacher_photo", "school_asset"].includes(file.purpose)) {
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
      { action: "file.view_private", module: "files", recordType: "uploaded_file", recordId: file.id, summary: `Viewed ${file.purpose}` },
    );
  }

  const res = NextResponse.redirect(url, 302);
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

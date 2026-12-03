import "./_load-env";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db, pool } from "../src/db/client";
import { students, uploadedFiles } from "../src/db/schema";
import { markFileDeleted, storeUpload } from "../src/features/files/service";
import { getPrivateStorage } from "../src/lib/storage/adapter";
import { check, fileRequest, Fixtures, login } from "./_test-fixtures";

/**
 * Live storage test against the real bucket. Creates two temporary students,
 * uploads a photo for one, and proves the other cannot read it. Cleans up after.
 * Needs the dev server on http://localhost:3000.
 */
async function main() {
  const fx = new Fixtures();
  try {
    const [A, B] = await fx.createTwoStudents();
    const ctxA = { actor: { userId: A.userId, username: A.username, role: "student" } };

    // A real JPEG carrying an EXIF marker, to prove metadata is stripped.
    const jpeg = await sharp({ create: { width: 900, height: 700, channels: 3, background: { r: 30, g: 120, b: 200 } } })
      .jpeg().withMetadata({ exif: { IFD0: { Copyright: "SECRET-EXIF-MARKER" } } }).toBuffer();

    const stored = await db.transaction((tx) =>
      storeUpload(tx, ctxA, {
        bytes: new Uint8Array(jpeg), originalName: "../../evil name.jpg", purpose: "student_photo",
        entityType: "student", entityId: A.studentId,
      }),
    );
    fx.fileIds.push(stored.id);
    await db.update(students).set({ photoFileId: stored.id }).where(eq(students.id, A.studentId));
    check("upload stored as WebP under entity path", stored.mimeType === "image/webp" && stored.storageKey.startsWith(`student/${A.studentId}/`), stored.storageKey);

    const { adapter } = getPrivateStorage();
    const obj = await adapter.get(stored.storageKey);
    const meta = await sharp(Buffer.from(obj.body)).metadata();
    check("stored object is re-encoded WebP, 600px or less", meta.format === "webp" && (meta.width ?? 9999) <= 600, `${meta.width}x${meta.height}`);
    check("EXIF marker was stripped", !Buffer.from(obj.body).includes("SECRET-EXIF-MARKER") && !meta.exif);
    const thumb = await adapter.head(stored.storageKey.replace(/\.webp$/, "-thumb.webp"));
    check("thumbnail exists", !!thumb && thumb.size > 0, `${thumb?.size} bytes`);

    const [row] = await db.select().from(uploadedFiles).where(eq(uploadedFiles.id, stored.id));
    check("row is private and the name is sanitised", row.visibility === "private" && !row.originalName.includes("/") && !row.originalName.includes(".."), row.originalName);

    const { env } = await import("../src/lib/env");
    const direct = await fetch(`${env.STORAGE_ENDPOINT}/${row.bucket}/${row.storageKey}`);
    check("bucket is private (unsigned GET refused)", direct.status === 401 || direct.status === 403, `status ${direct.status}`);

    const cookieA = await login(A.username);
    const cookieB = await login(B.username);

    const own = await fileRequest(stored.id, cookieA);
    const loc = own.headers.get("location") ?? "";
    check("owner gets a signed redirect", own.status === 302 && loc.includes("X-Amz-Signature"));
    const download = await fetch(loc);
    check("signed link downloads the image", download.status === 200 && (download.headers.get("content-type") ?? "").includes("webp"));

    check("ANOTHER STUDENT cannot fetch it (404)", (await fileRequest(stored.id, cookieB)).status === 404);
    check("signed-out visitor gets 404", (await fileRequest(stored.id, null)).status === 404);
    check("malformed id gets 404", (await fileRequest("not-a-uuid", cookieA)).status === 404);
    check("unknown id gets 404 (same as forbidden)", (await fileRequest("00000000-0000-4000-8000-000000000000", cookieA)).status === 404);

    const reject = async (label: string, bytes: Uint8Array, purpose: "student_photo" | "student_document") => {
      try {
        await db.transaction((tx) => storeUpload(tx, ctxA, {
          bytes, originalName: "x", purpose, entityType: "student", entityId: A.studentId,
        }));
        check(label, false, "was accepted");
      } catch (e) {
        check(label, e instanceof Error && e.name === "AppError", e instanceof Error ? e.message : "");
      }
    };
    const text = (s: string) => new TextEncoder().encode(s);
    await reject("script disguised as .jpg is rejected", text("<script>alert(1)</script>"), "student_photo");
    await reject("SVG is rejected", text('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), "student_document");
    await reject("file over 4 MB is rejected", new Uint8Array(4 * 1024 * 1024 + 1).fill(0xff), "student_document");
    await reject("PDF used as a photo is rejected", text("%PDF-1.4 test"), "student_photo");

    await db.transaction((tx) => markFileDeleted(tx, ctxA, stored.id));
    const [del] = await db.select().from(uploadedFiles).where(eq(uploadedFiles.id, stored.id));
    const days = ((del.purgeAfter?.getTime() ?? 0) - Date.now()) / 86_400_000;
    check("delete is soft with a ~30 day purge date", del.status === "deleted" && days > 29 && days < 31, `${days.toFixed(1)} days`);
    check("deleted file is no longer served", (await fileRequest(stored.id, cookieA)).status === 404);
    check("object is kept during the undo window", !!(await adapter.head(stored.storageKey)));
  } finally {
    await fx.cleanup();
    await pool.end();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

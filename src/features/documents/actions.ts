"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { AppError } from "@/lib/action-result";
import { secureAction } from "@/lib/secure-action";
import { documents, uploadedFiles } from "@/db/schema";
import { uploadDocumentSchema } from "./schemas";
import { z } from "zod";

function refresh() { revalidatePath("/admin/documents"); }

export const uploadDocumentAction = secureAction("documents.upload", {
  permission: "documents.upload",
  rateLimitPerMinute: 20,
  schema: uploadDocumentSchema,
  handler: async (input, { tx, audit, user }) => {
    // Note: file upload is handled separately via the existing file upload API.
    // This action expects a fileId to be provided after upload.
    const [row] = await tx.insert(documents).values({ ...input, issuedOn: input.issuedOn ?? null, expiresOn: input.expiresOn ?? null, notes: input.notes ?? null, uploadedBy: user.id }).returning();
    await audit({ action: "document.upload", module: "documents", recordType: "document", recordId: row.id, summary: `Uploaded document: ${row.title}` });
    refresh();
    return row;
  },
});

const deleteDocumentSchema = z.object({ id: z.uuid() });

export const deleteDocumentAction = secureAction("documents.delete", {
  permission: "documents.delete",
  rateLimitPerMinute: 10,
  schema: deleteDocumentSchema,
  handler: async (input, { tx, audit }) => {
    const [doc] = await tx.select().from(documents).where(eq(documents.id, input.id)).limit(1);
    if (!doc) throw new AppError("NOT_FOUND", "Document not found.");
    await tx.update(documents).set({ deletedAt: new Date() }).where(eq(documents.id, input.id));
    await audit({ action: "document.delete", module: "documents", recordType: "document", recordId: input.id, summary: `Deleted document: ${doc.title}` });
    refresh();
    return { id: input.id };
  },
});

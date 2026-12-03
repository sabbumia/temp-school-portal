import { z } from "zod";

export const DOCUMENT_CATEGORIES = ["birth_certificate", "transfer_certificate", "admission_form", "vaccination", "academic_certificate", "id_proof", "contract", "other"] as const;

export const uploadDocumentSchema = z.object({
  fileId: z.string().uuid("A file must be uploaded first"),
  studentId: z.string().uuid().optional(),
  teacherId: z.string().uuid().optional(),
  category: z.enum(DOCUMENT_CATEGORIES, { message: "Choose a category" }),
  title: z.string().trim().min(1, "Enter a title").max(200),
  issuedOn: z.string().optional(),
  expiresOn: z.string().optional(),
  visibleToStudent: z.boolean(),
  notes: z.string().max(500).optional(),
});

export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;

import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { documents, students, teachers, uploadedFiles } from "@/db/schema";

export async function listDocuments(studentId?: string, teacherId?: string) {
  return db
    .select({ id: documents.id, studentId: documents.studentId, teacherId: documents.teacherId, studentName: students.fullName, teacherName: teachers.fullName, category: documents.category, title: documents.title, fileId: documents.fileId, fileName: uploadedFiles.originalName, mimeType: uploadedFiles.mimeType, issuedOn: documents.issuedOn, expiresOn: documents.expiresOn, visibleToStudent: documents.visibleToStudent, notes: documents.notes, createdAt: documents.createdAt })
    .from(documents)
    .leftJoin(students, eq(students.id, documents.studentId))
    .leftJoin(teachers, eq(teachers.id, documents.teacherId))
    .innerJoin(uploadedFiles, eq(uploadedFiles.id, documents.fileId))
    .where(and(studentId ? eq(documents.studentId, studentId) : undefined, teacherId ? eq(documents.teacherId, teacherId) : undefined, isNull(documents.deletedAt)))
    .orderBy(desc(documents.createdAt));
}

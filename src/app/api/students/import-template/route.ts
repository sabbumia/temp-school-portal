import { NextResponse } from "next/server";
import { studentImportTemplate } from "@/features/students/import-rows";
import { can } from "@/lib/authorize";
import { getCurrentUser } from "@/lib/current-user";

/** GET /api/students/import-template: the CSV template for the student import. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.mustChangePassword || !(await can(user, "students.create"))) {
    return new NextResponse("Not found", { status: 404 });
  }
  return new NextResponse(`\uFEFF${studentImportTemplate()}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="student-import-template.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}

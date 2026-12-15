"use server";

import { z } from "zod";
import { secureQuery } from "@/lib/secure-query";
import { searchStudentForPayment, studentDueList } from "./queries";

/**
 * Reads the payment collector fetches after mount: searching for a student and
 * loading that student's outstanding dues. Both sit behind `fees.collect`,
 * matching the page that hosts them.
 */

export const searchStudentForPaymentQuery = secureQuery("fees.student_search", {
  permission: "fees.collect",
  schema: z.object({ query: z.string().trim().min(1).max(100) }),
  handler: ({ query }) => searchStudentForPayment(query),
});

export const studentDueListQuery = secureQuery("fees.student_dues", {
  permission: "fees.collect",
  schema: z.object({ studentId: z.uuid() }),
  handler: ({ studentId }) => studentDueList(studentId),
});

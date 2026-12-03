import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { AppError } from "@/lib/action-result";
import { academicSessions, classes, classSubjects, sections, studentEnrollments, studentHistory } from "@/db/schema";
import type { PromotionOutcome } from "./rollover-types";

export { PROMOTION_OUTCOMES } from "./rollover-types";
export type { PromotionOutcome } from "./rollover-types";

export interface RolloverDecision {
  enrollmentId: string;
  outcome: PromotionOutcome;
}

export interface RolloverResult {
  promoted: number;
  repeated: number;
  graduated: number;
  transferred: number;
}

/**
 * Pure service: executes the rollover inside the caller's transaction.
 * Copies class-subjects, closes old enrollments, creates new ones.
 */
export async function executeRollover(
  tx: Tx,
  sourceSessionId: string,
  targetSessionId: string,
  decisions: RolloverDecision[],
  actorId: string,
): Promise<RolloverResult> {
  const [source] = await tx.select().from(academicSessions).where(eq(academicSessions.id, sourceSessionId)).limit(1);
  const [target] = await tx.select().from(academicSessions).where(eq(academicSessions.id, targetSessionId)).limit(1);
  if (!source || !target) throw new AppError("NOT_FOUND", "Session not found.");
  if (sourceSessionId === targetSessionId) throw new AppError("VALIDATION", "Source and target sessions must be different.");

  // Copy class-subjects.
  const existingCs = await tx.select({ classId: classSubjects.classId, subjectId: classSubjects.subjectId })
    .from(classSubjects).where(eq(classSubjects.sessionId, targetSessionId));
  const existingKeys = new Set(existingCs.map((r) => `${r.classId}|${r.subjectId}`));
  const sourceCs = await tx.select().from(classSubjects).where(eq(classSubjects.sessionId, sourceSessionId));
  const toCopy = sourceCs.filter((r) => !existingKeys.has(`${r.classId}|${r.subjectId}`));
  if (toCopy.length > 0) {
    await tx.insert(classSubjects).values(toCopy.map((r) => ({
      sessionId: targetSessionId, classId: r.classId, subjectId: r.subjectId,
      isOptional: r.isOptional, fullMarks: r.fullMarks, passMarks: r.passMarks,
      countsInTotal: r.countsInTotal, sortOrder: r.sortOrder,
    })));
  }

  const allClasses = await tx.select({ id: classes.id, promotesToClassId: classes.promotesToClassId }).from(classes);
  const promotesTo = new Map(allClasses.map((c) => [c.id, c.promotesToClassId]));

  const targetSections = await tx.select({ id: sections.id, classId: sections.classId, name: sections.name })
    .from(sections).where(eq(sections.sessionId, targetSessionId));
  const targetSectionMap = new Map(targetSections.map((s) => [`${s.classId}|${s.name}`, s.id]));

  const decisionMap = new Map(decisions.map((d) => [d.enrollmentId, d.outcome]));
  const enrollmentIds = decisions.map((d) => d.enrollmentId);

  const enrollments = await tx.select({
    id: studentEnrollments.id, studentId: studentEnrollments.studentId,
    classId: studentEnrollments.classId, sectionId: studentEnrollments.sectionId,
    rollNo: studentEnrollments.rollNo,
  }).from(studentEnrollments).where(
    and(eq(studentEnrollments.sessionId, sourceSessionId), eq(studentEnrollments.status, "active"), inArray(studentEnrollments.id, enrollmentIds)),
  );

  const sectionNames = await tx.select({ id: sections.id, name: sections.name }).from(sections)
    .where(inArray(sections.id, [...new Set(enrollments.map((e) => e.sectionId))]));
  const sectionNameMap = new Map(sectionNames.map((s) => [s.id, s.name]));

  let promoted = 0, repeated = 0, graduated = 0, transferred = 0;

  for (const enrollment of enrollments) {
    const outcome = decisionMap.get(enrollment.id);
    if (!outcome) continue;

    const statusMap: Record<PromotionOutcome, string> = { promote: "promoted", repeat: "repeated", graduate: "graduated", transfer_out: "transferred_out" };
    await tx.update(studentEnrollments).set({ status: statusMap[outcome], leftOn: target.startDate })
      .where(eq(studentEnrollments.id, enrollment.id));

    if (outcome === "promote" || outcome === "repeat") {
      const targetClassId = outcome === "promote" ? (promotesTo.get(enrollment.classId) ?? enrollment.classId) : enrollment.classId;
      const sectionName = sectionNameMap.get(enrollment.sectionId) ?? "A";
      let targetSectionId = targetSectionMap.get(`${targetClassId}|${sectionName}`);
      if (!targetSectionId) {
        const [sec] = await tx.insert(sections).values({ sessionId: targetSessionId, classId: targetClassId, name: sectionName }).returning();
        targetSectionId = sec.id;
        targetSectionMap.set(`${targetClassId}|${sectionName}`, targetSectionId);
      }
      await tx.insert(studentEnrollments).values({
        studentId: enrollment.studentId, sessionId: targetSessionId, classId: targetClassId,
        sectionId: targetSectionId, rollNo: enrollment.rollNo, status: "active",
        enrolledOn: target.startDate, promotedFromEnrollmentId: enrollment.id,
      });
      await tx.insert(studentHistory).values({
        studentId: enrollment.studentId,
        eventType: outcome === "promote" ? "promotion" : "repeat",
        eventDate: target.startDate, sessionId: targetSessionId,
        details: { fromSession: source.name, toSession: target.name, outcome },
        recordedBy: actorId,
      });
    }

    if (outcome === "promote") promoted++;
    else if (outcome === "repeat") repeated++;
    else if (outcome === "graduate") graduated++;
    else transferred++;
  }

  return { promoted, repeated, graduated, transferred };
}

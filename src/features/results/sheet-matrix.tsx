import Link from "next/link";
import { PersonPhoto } from "@/components/shared/person-photo";
import { RemarksDialog } from "@/features/exams/remarks-dialog";
import { cn } from "@/lib/utils";
import { fmtGpa, fmtMarks, fmtPercent, ordinal } from "./stats";
import type { ResultSet, StudentResult } from "./types";
import { GradeChip, ResultBadge } from "./ui-bits";

function cellText(s: StudentResult, subjectId: string): { text: string; tone: string } {
  const c = s.cells[subjectId];
  if (!c) return { text: "-", tone: "text-muted-foreground" };
  if (c.markStatus === "absent") return { text: "AB", tone: "text-warning-foreground dark:text-warning" };
  if (c.markStatus === "exempt") return { text: "EX", tone: "text-muted-foreground" };
  if (c.markStatus !== "scored" || c.marks === null) return { text: "-", tone: "text-muted-foreground" };
  return { text: fmtMarks(c.marks), tone: c.isPass === false ? "font-semibold text-destructive" : "" };
}

/**
 * Full marks sheet: one row per student, one column per subject, then totals.
 * `cardHref` builds the link to a student's report card; `canRemark` shows the
 * remarks button (class teacher / admin only).
 */
export function MarksMatrix({
  set,
  students,
  cardHref,
  canRemark,
}: {
  set: ResultSet;
  students: StudentResult[];
  cardHref: (s: StudentResult) => string;
  canRemark: boolean;
}) {
  const fail = new Set(set.bands.filter((b) => b.isFail).map((b) => b.gradeLabel));
  return (
    <section className="results-sheet overflow-x-auto rounded-xl border">
      <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-2">
        <h3 className="text-sm font-semibold">Marks sheet</h3>
        <span className="text-[11px] text-muted-foreground">AB = absent · EX = exempt · red = failed subject</span>
      </div>
      <table className="w-full text-sm" style={{ minWidth: 520 + set.subjects.length * 64 }}>
        <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-10 bg-card px-2 py-2">Roll</th>
            <th className="sticky left-12 z-10 min-w-44 bg-card px-2 py-2">Student</th>
            {set.subjects.map((sub) => (
              <th key={sub.id} className="px-2 py-2 text-right" title={sub.name}>
                <span className="block max-w-20 truncate">{sub.code || sub.name}</span>
                <span className="block text-[10px] font-normal normal-case">/{fmtMarks(sub.fullMarks)}</span>
              </th>
            ))}
            <th className="px-2 py-2 text-right">Total</th>
            <th className="px-2 py-2 text-right">%</th>
            <th className="px-2 py-2 text-right">GPA</th>
            <th className="px-2 py-2 text-center">Grade</th>
            <th className="px-2 py-2 text-center">Pos.</th>
            <th className="px-2 py-2 text-center">Result</th>
            <th className="no-print px-2 py-2" />
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.resultId} className={cn("border-t", s.resultStatus === "fail" && "bg-destructive/5")}>
              <td className="tabular sticky left-0 z-10 bg-card px-2 py-1.5 text-muted-foreground">{s.rollNo ?? "-"}</td>
              <td className="sticky left-12 z-10 bg-card px-2 py-1.5">
                <Link href={cardHref(s)} className="flex items-center gap-2 font-medium hover:text-primary hover:underline">
                  <PersonPhoto name={s.fullName} fileId={s.photoFileId} className="no-print size-7" />
                  <span className="truncate">{s.fullName}</span>
                </Link>
              </td>
              {set.subjects.map((sub) => {
                const { text, tone } = cellText(s, sub.id);
                return <td key={sub.id} className={cn("tabular px-2 py-1.5 text-right", tone)}>{text}</td>;
              })}
              <td className="tabular px-2 py-1.5 text-right font-semibold">{fmtMarks(s.totalMarks)}</td>
              <td className="tabular px-2 py-1.5 text-right">{fmtPercent(s.percentage, 1)}</td>
              <td className="tabular px-2 py-1.5 text-right">{fmtGpa(s.gpa)}</td>
              <td className="px-2 py-1.5 text-center"><GradeChip label={s.gradeLabel} failLabels={fail} /></td>
              <td className="tabular px-2 py-1.5 text-center">{ordinal(s.sectionPosition)}</td>
              <td className="px-2 py-1.5 text-center"><ResultBadge status={s.resultStatus} /></td>
              <td className="no-print px-2 py-1.5 text-right">
                <div className="flex items-center justify-end gap-1">
                  {canRemark && (
                    <RemarksDialog examClassId={set.examClassId} enrollmentId={s.enrollmentId} studentName={s.fullName} existing={s.remarks} />
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

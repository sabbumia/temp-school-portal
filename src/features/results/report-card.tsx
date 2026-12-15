import { AttendanceAndRemarks, GradeLegend, PerformanceBars, Signatures } from "./report-card-extras";
import { CardHeader, StudentBlock, SummaryTiles } from "./report-card-parts";
import { SubjectTable } from "./report-card-table";
import type { ResultSet, StudentResult, SubjectStat } from "./types";

/**
 * One student's report card. Pure markup (a server component), so it can be
 * shown on screen and printed. `report-card` marks the print boundary: the
 * print styles page-break between cards when several are printed together.
 */
export function ReportCard({
  set,
  student,
  stats,
  sectionSize,
  classSize,
}: {
  set: ResultSet;
  student: StudentResult;
  /** Subject statistics for this student's section (highest, average). */
  stats: Record<string, SubjectStat>;
  sectionSize: number;
  classSize: number;
}) {
  return (
    <article className="report-card space-y-3 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6">
      <CardHeader set={set} />
      <StudentBlock set={set} s={student} />
      <SummaryTiles s={student} sectionSize={sectionSize} classSize={classSize} />
      <SubjectTable set={set} s={student} stats={stats} />
      <div className="grid gap-3 lg:grid-cols-2">
        <PerformanceBars set={set} s={student} stats={stats} />
        <GradeLegend bands={set.bands} />
      </div>
      <AttendanceAndRemarks s={student} />
      <Signatures set={set} s={student} />
    </article>
  );
}

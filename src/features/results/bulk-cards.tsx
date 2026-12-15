import { ReportCard } from "./report-card";
import type { ResultView } from "./viewer";

/** Every report card of the given students, one per page when printed. */
export function BulkCards({ view, sectionId }: { view: ResultView; sectionId?: string }) {
  const students = sectionId ? view.set.students.filter((s) => s.sectionId === sectionId) : view.set.students;
  return (
    <div className="space-y-6">
      {students.map((s) => (
        <ReportCard
          key={s.resultId}
          set={view.set}
          student={s}
          stats={view.sectionStats[s.sectionId] ?? {}}
          sectionSize={view.sectionSizes[s.sectionId] ?? 0}
          classSize={view.classSize}
        />
      ))}
    </div>
  );
}

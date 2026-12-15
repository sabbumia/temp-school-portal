import { PersonPhoto } from "@/components/shared/person-photo";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { fmtGpa, fmtMarks, fmtPercent, ordinal } from "./stats";
import type { ResultSet, StudentResult } from "./types";
import { ResultBadge } from "./ui-bits";

const EXAM_TYPE: Record<string, string> = { class_test: "Class test", midterm: "Mid-term", term: "Term", final: "Final", annual: "Annual", other: "Exam" };

export function CardHeader({ set }: { set: ResultSet }) {
  const { school } = set;
  const contact = [school.address, school.phone, school.email].filter(Boolean).join("  ·  ");
  return (
    <header className="border-b-2 border-primary pb-3 text-center">
      <h2 className="text-xl font-bold uppercase tracking-wide">{school.name}</h2>
      {contact && <p className="text-xs text-muted-foreground">{contact}</p>}
      {school.eiin && <p className="text-xs text-muted-foreground">EIIN: {school.eiin}</p>}
      <p className="mt-2 inline-block rounded-full bg-primary px-4 py-1 text-xs font-semibold uppercase tracking-widest text-primary-foreground" style={{ printColorAdjust: "exact" }}>
        Progress report card
      </p>
      <p className="mt-1.5 text-sm font-medium">
        {set.exam.name} <span className="text-muted-foreground">· {EXAM_TYPE[set.exam.examType] ?? "Exam"} · Session {set.session.name}</span>
      </p>
    </header>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-2 py-0.5 text-sm">
      <dt className="w-24 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium">{value || "-"}</dd>
    </div>
  );
}

export function StudentBlock({ set, s }: { set: ResultSet; s: StudentResult }) {
  return (
    <section className="flex items-start gap-4 rounded-xl border p-3">
      <PersonPhoto name={s.fullName} fileId={s.photoFileId} large className="size-20 shrink-0" />
      <dl className="grid min-w-0 flex-1 gap-x-6 sm:grid-cols-2">
        <Field label="Student" value={s.fullName} />
        <Field label="Student ID" value={<span className="font-mono text-xs">{s.studentCode}</span>} />
        <Field label="Class" value={`${set.classInfo.name} - ${s.sectionName}`} />
        <Field label="Roll no." value={s.rollNo} />
        <Field label="Father" value={s.fatherName} />
        <Field label="Mother" value={s.motherName} />
        <Field label="Date of birth" value={formatDate(s.dateOfBirth)} />
        <Field label="Gender" value={s.gender.charAt(0).toUpperCase() + s.gender.slice(1)} />
      </dl>
    </section>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "success" | "danger" }) {
  return (
    <div className="rounded-xl border bg-muted/30 px-3 py-2 text-center">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("tabular text-xl font-bold leading-tight", tone === "success" && "text-success", tone === "danger" && "text-destructive")}>{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function SummaryTiles({ s, sectionSize, classSize }: { s: StudentResult; sectionSize: number; classSize: number }) {
  const pass = s.resultStatus === "pass";
  return (
    <section className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="Total marks" value={fmtMarks(s.totalMarks)} sub={`of ${fmtMarks(s.totalFullMarks)}`} />
        <Tile label="Percentage" value={fmtPercent(s.percentage)} />
        <Tile label="GPA" value={fmtGpa(s.gpa)} />
        <Tile label="Grade" value={s.gradeLabel ?? "-"} tone={pass ? "success" : "danger"} />
        <Tile label="Section position" value={ordinal(s.sectionPosition)} sub={`of ${sectionSize}`} />
        <Tile label="Class position" value={ordinal(s.classPosition)} sub={`of ${classSize}`} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          Final result <ResultBadge status={s.resultStatus} />
        </span>
        <span className="text-xs text-muted-foreground">
          {s.failedSubjectCount > 0 ? `Failed in ${s.failedSubjectCount} subject${s.failedSubjectCount > 1 ? "s" : ""}` : pass ? "Passed in all subjects" : "Result is not final"}
        </span>
      </div>
    </section>
  );
}

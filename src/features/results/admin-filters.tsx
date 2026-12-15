import Link from "next/link";
import { Button } from "@/components/ui/button";

const selectClass =
  "h-9 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

interface Option { id: string; name: string }

/** Plain GET form: filters live in the URL and need no client JavaScript. */
export function AdminResultFilters({
  sessions,
  exams,
  classes,
  values,
}: {
  sessions: Option[];
  exams: Option[];
  classes: Option[];
  values: { session: string; exam: string; class: string; status: string };
}) {
  const active = Object.values(values).some(Boolean);
  return (
    <form method="get" className="no-print panel-shadow mb-4 flex flex-col gap-2 rounded-2xl border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center">
      <select name="session" defaultValue={values.session} aria-label="Session" className={selectClass}>
        <option value="">Session: all</option>
        {sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select name="exam" defaultValue={values.exam} aria-label="Exam" className={selectClass}>
        <option value="">Exam: all</option>
        {exams.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select name="class" defaultValue={values.class} aria-label="Class" className={selectClass}>
        <option value="">Class: all</option>
        {classes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select name="status" defaultValue={values.status} aria-label="Status" className={selectClass}>
        <option value="">Status: all</option>
        <option value="published">Published</option>
        <option value="completed">Completed</option>
        <option value="marks_entry">Marks entry</option>
        <option value="draft">Draft</option>
      </select>
      <Button type="submit" size="sm" className="h-9">Apply</Button>
      {active && <Link href="/admin/results" className="inline-flex h-9 items-center px-2 text-sm text-muted-foreground hover:text-foreground">Clear</Link>}
    </form>
  );
}

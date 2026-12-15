"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveMarksAction } from "./actions2";
import { MARK_STATUSES } from "./schemas";
import type { marksGridData } from "./queries";

type GridData = Awaited<ReturnType<typeof marksGridData>>;

export function MarksGrid({ data }: { data: GridData | null }) {
  const [pending, startTransition] = useTransition();
  const [subjectIdx, setSubjectIdx] = useState(0);
  const [marks, setMarks] = useState<Record<string, { status: string; obtained: string }>>({});

  if (!data) return <p className="text-sm text-muted-foreground">Choose an exam class from the Exams page to enter marks.</p>;

  const subject = data.subjects[subjectIdx];
  if (!subject) return <p className="text-sm text-muted-foreground">No subjects configured for this exam class.</p>;

  const visibleStudents = data.students.filter((s) => s.viewable[subjectIdx]);
  const editableStudents = visibleStudents.filter((s) => s.editable[subjectIdx]);
  const keyOf = (enrollmentId: string) => `${subject.id}|${enrollmentId}`;

  function save() {
    startTransition(async () => {
      const records = editableStudents.map((s) => {
        const existing = s.marks[subjectIdx];
        const m = marks[keyOf(s.enrollmentId)] ?? { status: existing?.markStatus ?? "pending", obtained: existing?.marksObtained ?? "" };
        return { enrollmentId: s.enrollmentId, markStatus: m.status as typeof MARK_STATUSES[number], marksObtained: m.obtained || undefined };
      });
      if (records.length === 0) { toast.error("You cannot edit marks for this subject."); return; }
      const r = await saveMarksAction({ examSubjectId: subject.id, records });
      if (r.ok) toast.success(`Saved marks for ${r.data.count} students`);
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">{subject.subjectName} ({subject.fullMarks} marks)</span>
        <div className="flex gap-1">
          {data.subjects.map((s, i) => (
            <Button key={s.id} variant={i === subjectIdx ? "default" : "outline"} size="sm" onClick={() => setSubjectIdx(i)}>{s.subjectName}</Button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2 w-12">Roll</th><th className="px-3 py-2">Student</th><th className="px-3 py-2 w-32">Status</th><th className="px-3 py-2 w-24">Marks</th></tr></thead>
          <tbody>
            {visibleStudents.map((s) => {
              const existing = s.marks[subjectIdx];
              const canEdit = s.editable[subjectIdx];
              const k = keyOf(s.enrollmentId);
              const m = marks[k] ?? { status: existing?.markStatus ?? "pending", obtained: existing?.marksObtained ?? "" };
              return (
                <tr key={s.enrollmentId} className="border-t">
                  <td className="px-3 py-2">{s.rollNo ?? "-"}</td>
                  <td className="px-3 py-2 font-medium">{s.fullName} <span className="text-xs text-muted-foreground">({s.sectionName})</span></td>
                  <td className="px-3 py-2">
                    <Select value={m.status} disabled={!canEdit} onValueChange={(v) => setMarks((prev) => ({ ...prev, [k]: { ...m, status: v ?? "pending" } }))}>
                      <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>{MARK_STATUSES.map((st) => <SelectItem key={st} value={st}>{st}</SelectItem>)}</SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Input className="h-8 w-20" value={m.obtained} onChange={(e) => setMarks((prev) => ({ ...prev, [k]: { ...m, obtained: e.target.value } }))} placeholder="0" disabled={!canEdit || m.status !== "scored"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editableStudents.length > 0 ? (
        <Button onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save marks</Button>
      ) : (
        <p className="text-sm text-muted-foreground">View only: you are not assigned to teach this subject, so you cannot edit these marks.</p>
      )}
    </div>
  );
}

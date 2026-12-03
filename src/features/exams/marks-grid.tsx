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

  function save() {
    startTransition(async () => {
      const records = data!.students.map((s) => {
        const m = marks[s.enrollmentId] ?? { status: "pending", obtained: "" };
        return { enrollmentId: s.enrollmentId, markStatus: m.status as typeof MARK_STATUSES[number], marksObtained: m.obtained || undefined };
      });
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
            {data.students.map((s) => {
              const existing = s.marks[subjectIdx];
              const m = marks[s.enrollmentId] ?? { status: existing?.markStatus ?? "pending", obtained: existing?.marksObtained ?? "" };
              return (
                <tr key={s.enrollmentId} className="border-t">
                  <td className="px-3 py-2">{s.rollNo ?? "-"}</td>
                  <td className="px-3 py-2 font-medium">{s.fullName} <span className="text-xs text-muted-foreground">({s.sectionName})</span></td>
                  <td className="px-3 py-2">
                    <Select value={m.status} onValueChange={(v) => setMarks((prev) => ({ ...prev, [s.enrollmentId]: { ...m, status: v ?? "pending" } }))}>
                      <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>{MARK_STATUSES.map((st) => <SelectItem key={st} value={st}>{st}</SelectItem>)}</SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Input className="h-8 w-20" value={m.obtained} onChange={(e) => setMarks((prev) => ({ ...prev, [s.enrollmentId]: { ...m, obtained: e.target.value } }))} placeholder="0" disabled={m.status !== "scored"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Button onClick={save} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save marks</Button>
    </div>
  );
}

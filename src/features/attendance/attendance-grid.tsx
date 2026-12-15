"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { markAttendanceAction } from "./actions";
import { sectionAttendanceQuery, sectionStudentsQuery } from "./query-actions";
import { ATTENDANCE_STATUSES, type AttendanceStatus } from "./schemas";

interface Section { id: string; name: string; className: string; enrolled: number }

export function AttendanceGrid({ sections, today }: { sections: Section[]; today: string }) {
  const [pending, startTransition] = useTransition();
  const [sectionId, setSectionId] = useState("");
  const [date, setDate] = useState(today);
  const [students, setStudents] = useState<{ enrollmentId: string; fullName: string; studentCode: string; rollNo: number | null }[]>([]);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);

  async function load() {
    if (!sectionId) return;
    let studs, existing;
    try {
      [studs, existing] = await Promise.all([
        sectionStudentsQuery({ sectionId }),
        sectionAttendanceQuery({ sectionId, date }),
      ]);
    } catch {
      toast.error("Could not load this section.");
      return;
    }
    setStudents(studs);
    const s: Record<string, AttendanceStatus> = {};
    const r: Record<string, string> = {};
    const existingMap = new Map(existing.map((e) => [e.enrollmentId, e]));
    for (const st of studs) {
      const ex = existingMap.get(st.enrollmentId);
      s[st.enrollmentId] = (ex?.status as AttendanceStatus) ?? "present";
      r[st.enrollmentId] = ex?.remark ?? "";
    }
    setStatuses(s);
    setRemarks(r);
    setLoaded(true);
  }

  function submit() {
    startTransition(async () => {
      const records = students.map((s) => ({ enrollmentId: s.enrollmentId, status: statuses[s.enrollmentId] ?? "present", remark: remarks[s.enrollmentId] || undefined }));
      const r = await markAttendanceAction({ sectionId, date, records });
      if (r.ok) toast.success(`Attendance saved for ${records.length} students`);
      else toast.error(r.message);
    });
  }

  const counts = { present: 0, absent: 0, late: 0, leave: 0 };
  for (const s of students) counts[statuses[s.enrollmentId] ?? "present"]++;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label>Section</Label>
          <Select value={sectionId} onValueChange={(v) => { setSectionId(v ?? ""); setLoaded(false); }}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Choose a section" /></SelectTrigger>
            <SelectContent>{sections.map((s) => <SelectItem key={s.id} value={s.id}>{s.className} {s.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="att-date">Date</Label>
          <Input id="att-date" type="date" value={date} onChange={(e) => { setDate(e.target.value); setLoaded(false); }} />
        </div>
        <Button onClick={load} disabled={!sectionId}>Load</Button>
      </div>

      {loaded && students.length > 0 && (
        <>
          <div className="flex gap-4 text-sm">
            <span className="text-emerald-600">Present: {counts.present}</span>
            <span className="text-amber-600">Late: {counts.late}</span>
            <span className="text-destructive">Absent: {counts.absent}</span>
            <span className="text-blue-600">Leave: {counts.leave}</span>
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="px-3 py-2 w-12">Roll</th>
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2 w-32">Status</th>
                  <th className="px-3 py-2">Remark</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.enrollmentId} className="border-t">
                    <td className="px-3 py-2 tabular-nums">{s.rollNo ?? "-"}</td>
                    <td className="px-3 py-2 font-medium">{s.fullName}</td>
                    <td className="px-3 py-2">
                      <Select value={statuses[s.enrollmentId] ?? "present"} onValueChange={(v) => setStatuses((prev) => ({ ...prev, [s.enrollmentId]: (v ?? "present") as AttendanceStatus }))}>
                        <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                        <SelectContent>{ATTENDANCE_STATUSES.map((st) => <SelectItem key={st} value={st}>{st}</SelectItem>)}</SelectContent>
                      </Select>
                    </td>
                    <td className="px-3 py-2">
                      <Input className="h-8 w-32" value={remarks[s.enrollmentId] ?? ""} onChange={(e) => setRemarks((prev) => ({ ...prev, [s.enrollmentId]: e.target.value }))} placeholder="Optional" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button onClick={submit} disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            Save attendance
          </Button>
        </>
      )}
      {loaded && students.length === 0 && <p className="text-sm text-muted-foreground">No students in this section.</p>}
    </div>
  );
}

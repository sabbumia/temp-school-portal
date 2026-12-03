"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { markTeacherAttendanceAction } from "./actions2";
import { TEACHER_ATTENDANCE_STATUSES, type markTeacherAttendanceSchema } from "./schemas";
import type { z } from "zod";

type TeacherAttendanceStatus = z.infer<typeof markTeacherAttendanceSchema>["records"][number]["status"];

type Teacher = { id: string; fullName: string; employeeId: string };
type Existing = { id: string; teacherId: string; status: string; checkInTime: string | null; checkOutTime: string | null; remark: string | null };

export function TeacherAttendanceGrid({ teachers, existing, today }: { teachers: Teacher[]; existing: Existing[]; today: string }) {
  const [pending, startTransition] = useTransition();
  const [date, setDate] = useState(today);
  const existingMap = new Map(existing.map((e) => [e.teacherId, e]));
  const [statuses, setStatuses] = useState<Record<string, string>>(() => {
    const s: Record<string, string> = {};
    for (const t of teachers) s[t.id] = existingMap.get(t.id)?.status ?? "present";
    return s;
  });
  const [checkIns, setCheckIns] = useState<Record<string, string>>(() => {
    const c: Record<string, string> = {};
    for (const t of teachers) c[t.id] = existingMap.get(t.id)?.checkInTime ?? "";
    return c;
  });
  const [checkOuts, setCheckOuts] = useState<Record<string, string>>(() => {
    const c: Record<string, string> = {};
    for (const t of teachers) c[t.id] = existingMap.get(t.id)?.checkOutTime ?? "";
    return c;
  });
  const [remarks, setRemarks] = useState<Record<string, string>>(() => {
    const r: Record<string, string> = {};
    for (const t of teachers) r[t.id] = existingMap.get(t.id)?.remark ?? "";
    return r;
  });

  function submit() {
    startTransition(async () => {
      const records = teachers.map((t) => ({
        teacherId: t.id, status: (statuses[t.id] ?? "present") as TeacherAttendanceStatus,
        checkInTime: checkIns[t.id] || undefined, checkOutTime: checkOuts[t.id] || undefined,
        remark: remarks[t.id] || undefined,
      }));
      const r = await markTeacherAttendanceAction({ date, records });
      if (r.ok) toast.success(`Attendance saved for ${records.length} teachers`);
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div><Label htmlFor="att-date">Date</Label><Input id="att-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-3 py-2">Teacher</th>
              <th className="px-3 py-2 w-32">Status</th>
              <th className="px-3 py-2 w-24">Check in</th>
              <th className="px-3 py-2 w-24">Check out</th>
              <th className="px-3 py-2">Remark</th>
            </tr>
          </thead>
          <tbody>
            {teachers.map((t) => (
              <tr key={t.id} className="border-t">
                <td className="px-3 py-2 font-medium">{t.fullName} <span className="text-xs text-muted-foreground">({t.employeeId})</span></td>
                <td className="px-3 py-2">
                  <Select value={statuses[t.id] ?? "present"} onValueChange={(v) => setStatuses((prev) => ({ ...prev, [t.id]: v ?? "present" }))}>
                    <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>{TEACHER_ATTENDANCE_STATUSES.map((st) => <SelectItem key={st} value={st}>{st}</SelectItem>)}</SelectContent>
                  </Select>
                </td>
                <td className="px-3 py-2"><Input className="h-8 w-20" type="time" value={checkIns[t.id] ?? ""} onChange={(e) => setCheckIns((prev) => ({ ...prev, [t.id]: e.target.value }))} /></td>
                <td className="px-3 py-2"><Input className="h-8 w-20" type="time" value={checkOuts[t.id] ?? ""} onChange={(e) => setCheckOuts((prev) => ({ ...prev, [t.id]: e.target.value }))} /></td>
                <td className="px-3 py-2"><Input className="h-8 w-32" value={remarks[t.id] ?? ""} onChange={(e) => setRemarks((prev) => ({ ...prev, [t.id]: e.target.value }))} placeholder="Optional" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button onClick={submit} disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} Save attendance</Button>
    </div>
  );
}

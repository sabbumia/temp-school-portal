"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  attendanceCorrectionsQuery,
  dailyAttendanceSummaryQuery,
  sectionAttendanceQuery,
  sectionStudentsQuery,
} from "./query-actions";
import { correctAttendanceAction } from "./actions";
import { ATTENDANCE_STATUSES, type AttendanceStatus } from "./schemas";
import type { dailyAttendanceSummary } from "./queries";

type SummaryRow = Awaited<ReturnType<typeof dailyAttendanceSummary>>[number];

export function AdminAttendanceView({ summary, today, sessionId }: { summary: SummaryRow[]; today: string; sessionId: string | null }) {
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState(summary);
  const [pending, startTransition] = useTransition();
  const [detailSection, setDetailSection] = useState<string | null>(null);
  const [detailStudents, setDetailStudents] = useState<{ enrollmentId: string; fullName: string; rollNo: number | null; status: string; remark: string | null; attendanceId: string | null }[]>([]);
  const [corrections, setCorrections] = useState<{ id: string; studentName: string; oldStatus: string; newStatus: string; reason: string; correctedBy: string | null }[]>([]);

  async function loadDate(d: string) {
    setDate(d);
    if (!sessionId) return;
    startTransition(async () => {
      try {
        setRows(await dailyAttendanceSummaryQuery({ sessionId, date: d }));
      } catch {
        toast.error("Could not load that date.");
      }
    });
  }

  async function openSection(sectionId: string) {
    setDetailSection(sectionId);
    let studs, existing, corrs;
    try {
      [studs, existing, corrs] = await Promise.all([
        sectionStudentsQuery({ sectionId }),
        sectionAttendanceQuery({ sectionId, date }),
        attendanceCorrectionsQuery({ date }),
      ]);
    } catch {
      toast.error("Could not load section details.");
      return;
    }
    const existingMap = new Map(existing.map((e: { enrollmentId: string; id: string; status: string; remark: string | null }) => [e.enrollmentId, e]));
    setDetailStudents(studs.map((s: { enrollmentId: string; fullName: string; rollNo: number | null }) => {
      const ex = existingMap.get(s.enrollmentId);
      return { enrollmentId: s.enrollmentId, fullName: s.fullName, rollNo: s.rollNo, status: ex?.status ?? "unmarked", remark: ex?.remark ?? null, attendanceId: ex?.id ?? null };
    }));
    setCorrections(corrs);
  }

  function correct(attendanceId: string, newStatus: string) {
    const reason = prompt("Reason for correction:");
    if (!reason) return;
    startTransition(async () => {
      const r = await correctAttendanceAction({ attendanceId, newStatus: newStatus as AttendanceStatus, reason });
      if (r.ok) { toast.success("Corrected"); if (detailSection) openSection(detailSection); }
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <div><Label htmlFor="att-date">Date</Label><Input id="att-date" type="date" value={date} onChange={(e) => loadDate(e.target.value)} /></div>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="px-3 py-2">Section</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Present</th>
              <th className="px-3 py-2">Absent</th>
              <th className="px-3 py-2">Leave</th>
              <th className="px-3 py-2">Unmarked</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sectionId} className="border-t cursor-pointer hover:bg-muted/30" onClick={() => openSection(r.sectionId)}>
                <td className="px-3 py-2 font-medium">{r.className} {r.sectionName}</td>
                <td className="px-3 py-2">{r.total}</td>
                <td className="px-3 py-2 text-emerald-600">{r.present}</td>
                <td className="px-3 py-2 text-destructive">{r.absent}</td>
                <td className="px-3 py-2 text-blue-600">{r.leave}</td>
                <td className="px-3 py-2 text-amber-600">{r.unmarked}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detailSection && (
        <div className="space-y-4 rounded-lg border p-4">
          <h3 className="font-medium">Section detail</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Roll</th><th className="px-3 py-2">Student</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Remark</th><th className="px-3 py-2">Correct</th></tr></thead>
              <tbody>
                {detailStudents.map((s) => (
                  <tr key={s.enrollmentId} className="border-t">
                    <td className="px-3 py-2">{s.rollNo ?? "-"}</td>
                    <td className="px-3 py-2 font-medium">{s.fullName}</td>
                    <td className="px-3 py-2">{s.status}</td>
                    <td className="px-3 py-2 text-muted-foreground">{s.remark ?? "-"}</td>
                    <td className="px-3 py-2">
                      {s.attendanceId && ATTENDANCE_STATUSES.filter((st) => st !== s.status).map((st) => (
                        <Button key={st} variant="ghost" size="sm" onClick={() => correct(s.attendanceId!, st)} disabled={pending}>{st}</Button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {corrections.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-2">Corrections</h4>
              <div className="text-xs space-y-1">
                {corrections.map((c) => <div key={c.id}>{c.studentName}: {c.oldStatus} → {c.newStatus} — {c.reason} {c.correctedBy && `(by ${c.correctedBy})`}</div>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ExamCreateForm } from "./exam-create-form";
import { ExamClassSetupForm } from "./exam-class-setup-form";
import type { listExams, listGradingScales } from "./queries";
import type { listSessions, classOptions } from "@/features/academic/queries";

type ExamRow = Awaited<ReturnType<typeof listExams>>[number];

export function ExamList({ exams, sessions, classes, scales }: { exams: ExamRow[]; sessions: Awaited<ReturnType<typeof listSessions>>; classes: Awaited<ReturnType<typeof classOptions>>; scales: Awaited<ReturnType<typeof listGradingScales>> }) {
  const [open, setOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupExamId, setSetupExamId] = useState("");

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> New exam</Button>} />
        <DialogContent><DialogHeader><DialogTitle>New exam</DialogTitle></DialogHeader><ExamCreateForm sessions={sessions} onDone={() => setOpen(false)} /></DialogContent>
      </Dialog>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Session</th><th className="px-3 py-2">Dates</th><th className="px-3 py-2"></th></tr></thead>
          <tbody>
            {exams.map((e) => (
              <tr key={e.id} className="border-t">
                <td className="px-3 py-2 font-medium"><Link href={`/admin/exams/${e.id}`} className="hover:underline">{e.name}</Link></td>
                <td className="px-3 py-2"><Badge variant="outline">{e.examType}</Badge></td>
                <td className="px-3 py-2">{e.sessionName}</td>
                <td className="px-3 py-2">{e.startDate ?? "-"} – {e.endDate ?? "-"}</td>
                <td className="px-3 py-2"><Button variant="outline" size="sm" onClick={() => { setSetupExamId(e.id); setSetupOpen(true); }}>Add class</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent><DialogHeader><DialogTitle>Add class to exam</DialogTitle></DialogHeader><ExamClassSetupForm classes={classes} scales={scales} examinationId={setupExamId} onDone={() => setSetupOpen(false)} /></DialogContent>
      </Dialog>
    </div>
  );
}

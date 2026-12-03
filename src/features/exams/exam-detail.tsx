"use client";

import { useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { changeExamClassStatusAction } from "./actions";
import { calculateResultsAction } from "./actions3";
import { publishResultsAction, unpublishResultsAction } from "./actions4";
import type { getExam, listExamClasses } from "./queries";

type ExamClass = Awaited<ReturnType<typeof listExamClasses>>[number];

const statusVariant: Record<string, "default" | "secondary" | "outline" | "destructive"> = { draft: "secondary", marks_entry: "default", completed: "outline", published: "destructive" };

export function ExamDetail({ exam, examClasses }: { exam: NonNullable<Awaited<ReturnType<typeof getExam>>>; examClasses: ExamClass[] }) {
  const [pending, startTransition] = useTransition();

  function changeStatus(id: string, status: string) {
    startTransition(async () => {
      const r = await changeExamClassStatusAction({ id, status: status as "draft" | "marks_entry" | "completed" | "published" });
      if (r.ok) toast.success(`Status changed to ${status}`);
      else toast.error(r.message);
    });
  }

  function calculate(ecId: string) {
    startTransition(async () => {
      const r = await calculateResultsAction({ examClassId: ecId });
      if (r.ok) toast.success(`Results calculated for ${r.data.count} students`);
      else toast.error(r.message);
    });
  }

  function publish(ecId: string) {
    startTransition(async () => {
      const r = await publishResultsAction({ examClassId: ecId });
      if (r.ok) toast.success("Results published");
      else toast.error(r.message);
    });
  }

  function unpublish(ecId: string) {
    startTransition(async () => {
      const r = await unpublishResultsAction({ examClassId: ecId });
      if (r.ok) toast.success("Results unpublished");
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left"><tr><th className="px-3 py-2">Class</th><th className="px-3 py-2">Grading scale</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Actions</th></tr></thead>
          <tbody>
            {examClasses.map((ec) => (
              <tr key={ec.id} className="border-t">
                <td className="px-3 py-2 font-medium">{ec.className}</td>
                <td className="px-3 py-2">{ec.gradingScaleName}</td>
                <td className="px-3 py-2"><Badge variant={statusVariant[ec.status]}>{ec.status}</Badge></td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1">
                    {ec.status === "draft" && <Button variant="outline" size="sm" onClick={() => changeStatus(ec.id, "marks_entry")} disabled={pending}>Open marks entry</Button>}
                    {ec.status === "marks_entry" && <><Button variant="outline" size="sm" onClick={() => changeStatus(ec.id, "completed")} disabled={pending}>Close entry</Button><Button variant="outline" size="sm" onClick={() => calculate(ec.id)} disabled={pending}>Calculate</Button></>}
                    {ec.status === "completed" && <><Button variant="outline" size="sm" onClick={() => changeStatus(ec.id, "marks_entry")} disabled={pending}>Reopen</Button><Button variant="outline" size="sm" onClick={() => calculate(ec.id)} disabled={pending}>Recalculate</Button><Button onClick={() => publish(ec.id)} disabled={pending}>Publish</Button></>}
                    {ec.status === "published" && <Button variant="outline" size="sm" onClick={() => unpublish(ec.id)} disabled={pending}>Unpublish</Button>}
                    <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/teacher/marks?examClass=${ec.id}`} />}>Marks grid</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

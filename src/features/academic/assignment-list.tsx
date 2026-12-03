"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createAssignmentAction, deleteAssignmentAction } from "./actions2";
import type { listAssignments } from "./queries2";
import type { listSessions } from "./queries";
import { AssignmentForm } from "./assignment-form";

type Row = Awaited<ReturnType<typeof listAssignments>>[number];

export function AssignmentList({ rows, sessions }: { rows: Row[]; sessions: Awaited<ReturnType<typeof listSessions>> }) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();

  const columns: Column<Row>[] = [
    { key: "teacher", header: "Teacher", mobile: "primary", cell: (a) => <span className="font-medium">{a.teacherName}</span> },
    { key: "section", header: "Section", cell: (a) => `${a.className} ${a.sectionName}` },
    { key: "subject", header: "Subject", cell: (a) => a.subjectName },
    { key: "session", header: "Session", cell: (a) => a.sessionName },
    {
      key: "actions", header: "", cell: (a) => (
        <Button variant="ghost" size="icon" onClick={() => { if (confirm("Remove this assignment?")) startTransition(async () => { const r = await deleteAssignmentAction({ id: a.id }); if (r.ok) toast.success("Removed"); else toast.error(r.message); }); }}>
          <Trash2 className="size-4 text-destructive" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> New assignment</Button>} />
        <DialogContent>
          <DialogHeader><DialogTitle>Assign teacher</DialogTitle></DialogHeader>
          <AssignmentForm sessions={sessions} onDone={() => setOpen(false)} action={createAssignmentAction} />
        </DialogContent>
      </Dialog>
      <DataTable columns={columns} rows={rows} rowKey={(a) => a.id} emptyTitle="No assignments" emptyDescription="Assign teachers to sections and subjects." />
    </div>
  );
}

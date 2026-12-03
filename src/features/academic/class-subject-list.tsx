"use client";

import { useState, useTransition } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createClassSubjectAction, deleteClassSubjectAction, updateClassSubjectAction } from "./actions2";
import type { listClassSubjects } from "./queries2";
import type { listSessions, classOptions } from "./queries";
import { ClassSubjectForm } from "./class-subject-form";

type Row = Awaited<ReturnType<typeof listClassSubjects>>[number];

export function ClassSubjectList({ rows, sessions, classes }: { rows: Row[]; sessions: Awaited<ReturnType<typeof listSessions>>; classes: Awaited<ReturnType<typeof classOptions>> }) {
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();

  const columns: Column<Row>[] = [
    { key: "subject", header: "Subject", mobile: "primary", cell: (cs) => <span className="font-medium">{cs.subjectName} <span className="text-muted-foreground">({cs.subjectCode})</span></span> },
    { key: "class", header: "Class", cell: (cs) => `${cs.className} (${cs.sessionName})` },
    { key: "marks", header: "Marks", cell: (cs) => `${cs.passMarks} / ${cs.fullMarks}` },
    { key: "optional", header: "Optional", cell: (cs) => <Badge variant={cs.isOptional ? "secondary" : "outline"}>{cs.isOptional ? "Yes" : "No"}</Badge> },
    { key: "counts", header: "Counts in total", cell: (cs) => cs.countsInTotal ? "Yes" : "No" },
    {
      key: "actions", header: "", cell: (cs) => (
        <div className="flex items-center gap-1 justify-end">
          <Button variant="ghost" size="icon" onClick={() => { setEditing(cs); setOpen(true); }}><Pencil className="size-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => { if (confirm("Remove this subject?")) startTransition(async () => { const r = await deleteClassSubjectAction({ id: cs.id }); if (r.ok) toast.success("Removed"); else toast.error(r.message); }); }}>
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> Add subject to class</Button>} />
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit class subject" : "Add subject to class"}</DialogTitle></DialogHeader>
          <ClassSubjectForm existing={editing} sessions={sessions} classes={classes} onDone={() => { setOpen(false); setEditing(null); }} action={editing ? (input) => updateClassSubjectAction({ ...input, id: editing.id }) : createClassSubjectAction} />
        </DialogContent>
      </Dialog>
      <DataTable columns={columns} rows={rows} rowKey={(cs) => cs.id} emptyTitle="No class subjects" emptyDescription="Assign subjects to classes for a session." />
    </div>
  );
}

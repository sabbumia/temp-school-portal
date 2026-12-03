"use client";

import { useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createSubjectAction, updateSubjectAction } from "./actions2";
import type { listSubjects } from "./queries2";
import { SubjectForm } from "./subject-form";

type Row = Awaited<ReturnType<typeof listSubjects>>[number];

export function SubjectList({ rows }: { rows: Row[] }) {
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);

  const columns: Column<Row>[] = [
    { key: "name", header: "Name", mobile: "primary", cell: (s) => <span className="font-medium">{s.name}</span> },
    { key: "code", header: "Code", cell: (s) => <span className="font-mono text-xs">{s.code}</span> },
    { key: "type", header: "Type", cell: (s) => <Badge variant="outline">{s.subjectType}</Badge> },
    { key: "active", header: "Active", cell: (s) => <Badge variant={s.isActive ? "default" : "secondary"}>{s.isActive ? "Yes" : "No"}</Badge> },
    { key: "actions", header: "", cell: (s) => <Button variant="ghost" size="icon" onClick={() => { setEditing(s); setOpen(true); }}><Pencil className="size-4" /></Button> },
  ];

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> New subject</Button>} />
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit subject" : "New subject"}</DialogTitle></DialogHeader>
          <SubjectForm existing={editing} onDone={() => { setOpen(false); setEditing(null); }} action={editing ? (input) => updateSubjectAction({ ...input, id: editing.id }) : createSubjectAction} />
        </DialogContent>
      </Dialog>
      <DataTable columns={columns} rows={rows} rowKey={(s) => s.id} emptyTitle="No subjects" emptyDescription="Add the first subject." />
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createSectionAction, deleteSectionAction, updateSectionAction } from "./actions-classes";
import type { listSections, listSessions, classOptions } from "./queries";
import { SectionForm } from "./section-form";

type Row = Awaited<ReturnType<typeof listSections>>[number];

export function SectionList({ rows, sessions, classes }: { rows: Row[]; sessions: Awaited<ReturnType<typeof listSessions>>; classes: Awaited<ReturnType<typeof classOptions>> }) {
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);

  const columns: Column<Row>[] = [
    { key: "name", header: "Section", mobile: "primary", cell: (s) => <span className="font-medium">{s.className} {s.name}</span> },
    { key: "session", header: "Session", cell: (s) => s.sessionName },
    { key: "teacher", header: "Class teacher", cell: (s) => s.classTeacherName ?? "-" },
    { key: "capacity", header: "Capacity", cell: (s) => s.capacity ? `${s.enrolled} / ${s.capacity}` : `${s.enrolled} (unlimited)` },
    { key: "room", header: "Room", cell: (s) => s.room ?? "-" },
    {
      key: "actions", header: "", cell: (s) => (
        <div className="flex items-center gap-1 justify-end">
          <Button variant="ghost" size="icon" onClick={() => { setEditing(s); setOpen(true); }}><Pencil className="size-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => { if (confirm("Delete this section?")) startTransition(async () => { const r = await deleteSectionAction({ id: s.id }); if (r.ok) toast.success("Deleted"); else toast.error(r.message); }); }}>
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> New section</Button>} />
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit section" : "New section"}</DialogTitle></DialogHeader>
          <SectionForm existing={editing} sessions={sessions} classes={classes} onDone={() => { setOpen(false); setEditing(null); }} action={editing ? (input) => updateSectionAction({ ...input, id: editing.id }) : createSectionAction} />
        </DialogContent>
      </Dialog>
      <DataTable columns={columns} rows={rows} rowKey={(s) => s.id} emptyTitle="No sections" emptyDescription="Create the first section." />
    </div>
  );
}

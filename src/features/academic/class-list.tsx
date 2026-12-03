"use client";

import { useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createClassAction, updateClassAction } from "./actions-classes";
import type { listClasses } from "./queries";
import { ClassForm } from "./class-form";

type Row = Awaited<ReturnType<typeof listClasses>>[number];

export function ClassList({ rows }: { rows: Row[] }) {
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);

  const columns: Column<Row>[] = [
    { key: "name", header: "Name", mobile: "primary", cell: (c) => <span className="font-medium">{c.name}</span> },
    { key: "code", header: "Code", cell: (c) => <span className="font-mono text-xs">{c.code}</span> },
    { key: "level", header: "Order", cell: (c) => c.levelOrder },
    { key: "promotes", header: "Promotes to", cell: (c) => c.promotesToName ?? "-" },
    { key: "active", header: "Active", cell: (c) => <Badge variant={c.isActive ? "default" : "secondary"}>{c.isActive ? "Yes" : "No"}</Badge> },
    {
      key: "actions", header: "", cell: (c) => (
        <Button variant="ghost" size="icon" onClick={() => { setEditing(c); setOpen(true); }}>
          <Pencil className="size-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button><Plus className="size-4" /> New class</Button>} />
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit class" : "New class"}</DialogTitle></DialogHeader>
          <ClassForm existing={editing} onDone={() => { setOpen(false); setEditing(null); }} action={editing ? (input) => updateClassAction({ ...input, id: editing.id }) : createClassAction} />
        </DialogContent>
      </Dialog>
      <DataTable columns={columns} rows={rows} rowKey={(c) => c.id} emptyTitle="No classes" emptyDescription="Add the first class level." />
    </div>
  );
}

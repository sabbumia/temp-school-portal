"use client";

import { useState, useTransition } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { deleteEventAction } from "./actions2";
import { EventForm } from "./event-form";
import type { listEvents } from "./queries2";
import type { listSessions } from "@/features/academic/queries";

type EventRow = Awaited<ReturnType<typeof listEvents>>[number];

export function EventList({ events, sessions }: { events: EventRow[]; sessions: Awaited<ReturnType<typeof listSessions>> }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);

  function remove(id: string) {
    if (!confirm("Delete this event?")) return;
    startTransition(async () => {
      const r = await deleteEventAction({ id });
      if (r.ok) toast.success("Deleted");
      else toast.error(r.message);
    });
  }

  return (
    <div className="space-y-4">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> New event</Button>} />
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit event" : "New event"}</DialogTitle></DialogHeader>
          <EventForm sessions={sessions} existing={editing} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr><th className="px-3 py-2">Title</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Dates</th><th className="px-3 py-2">Session</th><th className="px-3 py-2">Closed</th><th className="px-3 py-2"></th></tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t">
                <td className="px-3 py-2 font-medium">{e.title}</td>
                <td className="px-3 py-2"><Badge variant="outline">{e.eventType}</Badge></td>
                <td className="px-3 py-2">{e.startDate} – {e.endDate}</td>
                <td className="px-3 py-2">{e.sessionName}</td>
                <td className="px-3 py-2">{e.isSchoolClosed ? "Yes" : "No"}</td>
                <td className="px-3 py-2"><div className="flex gap-1"><Button variant="ghost" size="icon" onClick={() => { setEditing(e); setOpen(true); }}><Pencil className="size-4" /></Button><Button variant="ghost" size="icon" onClick={() => remove(e.id)}><Trash2 className="size-4 text-destructive" /></Button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createLeaveAction, decideLeaveAction } from "./actions2";
import { LEAVE_TYPES, type CreateLeaveInput } from "./schemas";

type Request = { id: string; teacherName?: string; leaveType: string; fromDate: string; toDate: string; reason: string | null; status: string; decidedByName?: string | null; decisionNote?: string | null };

export function LeavePanel({ requests, isAdmin }: { requests: Request[]; isAdmin: boolean }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CreateLeaveInput>({ leaveType: "casual", fromDate: "", toDate: "", reason: "" });

  function submit() {
    startTransition(async () => {
      const r = await createLeaveAction(form);
      if (r.ok) { toast.success("Leave request submitted"); setOpen(false); }
      else toast.error(r.message);
    });
  }

  function decide(id: string, decision: "approved" | "rejected") {
    const note = prompt("Optional note:");
    startTransition(async () => {
      const r = await decideLeaveAction({ id, decision, note: note || undefined });
      if (r.ok) toast.success(`${decision} leave request`);
      else toast.error(r.message);
    });
  }

  const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = { pending: "secondary", approved: "default", rejected: "destructive", cancelled: "outline" };

  return (
    <div className="space-y-4">
      {!isAdmin && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button>Request leave</Button>} />
          <DialogContent>
            <DialogHeader><DialogTitle>Request leave</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Type</Label>
                <Select value={form.leaveType} onValueChange={(v) => setForm((f) => ({ ...f, leaveType: (v ?? "casual") as typeof LEAVE_TYPES[number] }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{LEAVE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label htmlFor="from">From</Label><Input id="from" type="date" value={form.fromDate} onChange={(e) => setForm((f) => ({ ...f, fromDate: e.target.value }))} /></div>
                <div><Label htmlFor="to">To</Label><Input id="to" type="date" value={form.toDate} onChange={(e) => setForm((f) => ({ ...f, toDate: e.target.value }))} /></div>
              </div>
              <div><Label htmlFor="reason">Reason</Label><Textarea id="reason" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} rows={3} /></div>
              <Button onClick={submit} disabled={pending} className="w-full">{pending && <Loader2 className="size-4 animate-spin" />} Submit</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              {isAdmin && <th className="px-3 py-2">Teacher</th>}
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Dates</th>
              <th className="px-3 py-2">Reason</th>
              <th className="px-3 py-2">Status</th>
              {isAdmin && <th className="px-3 py-2">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id} className="border-t">
                {isAdmin && <td className="px-3 py-2 font-medium">{r.teacherName}</td>}
                <td className="px-3 py-2">{r.leaveType}</td>
                <td className="px-3 py-2">{r.fromDate} – {r.toDate}</td>
                <td className="px-3 py-2 max-w-xs truncate">{r.reason ?? "-"}</td>
                <td className="px-3 py-2"><Badge variant={statusVariant[r.status]}>{r.status}</Badge></td>
                {isAdmin && r.status === "pending" && (
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <Button variant="outline" size="sm" onClick={() => decide(r.id, "approved")} disabled={pending}>Approve</Button>
                      <Button variant="outline" size="sm" onClick={() => decide(r.id, "rejected")} disabled={pending}>Reject</Button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

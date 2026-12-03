"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveRemarksAction } from "./actions5";

export function RemarksDialog({ examClassId, enrollmentId, studentName, existing }: { examClassId: string; enrollmentId: string; studentName: string; existing?: { classTeacherRemark: string | null; adminRemark: string | null; conductGrade: string | null } | null }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    classTeacherRemark: existing?.classTeacherRemark ?? "",
    adminRemark: existing?.adminRemark ?? "",
    conductGrade: existing?.conductGrade ?? "",
  });

  function submit() {
    startTransition(async () => {
      const r = await saveRemarksAction({ examClassId, enrollmentId, ...form });
      if (r.ok) { toast.success("Remarks saved"); setOpen(false); }
      else toast.error(r.message);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm">Remarks</Button>} />
      <DialogContent>
        <DialogHeader><DialogTitle>Remarks for {studentName}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label htmlFor="ctr">Class teacher remark</Label><Textarea id="ctr" value={form.classTeacherRemark} onChange={(e) => setForm((f) => ({ ...f, classTeacherRemark: e.target.value }))} rows={3} /></div>
          <div><Label htmlFor="ar">Admin remark</Label><Textarea id="ar" value={form.adminRemark} onChange={(e) => setForm((f) => ({ ...f, adminRemark: e.target.value }))} rows={3} /></div>
          <div><Label htmlFor="cg">Conduct grade</Label><Input id="cg" value={form.conductGrade} onChange={(e) => setForm((f) => ({ ...f, conductGrade: e.target.value }))} /></div>
          <Button onClick={submit} disabled={pending} className="w-full">{pending && <Loader2 className="size-4 animate-spin" />} Save remarks</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

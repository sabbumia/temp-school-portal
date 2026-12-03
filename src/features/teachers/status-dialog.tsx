"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { selectClass } from "@/features/students/student-fields";
import { changeTeacherStatusAction } from "./actions";
import { EMPLOYMENT_LABEL, EMPLOYMENT_STATUSES, LEAVING_STATUSES, type EmploymentStatus } from "./schemas";

export function TeacherStatusDialog({ id, current, today }: { id: string; current: string; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(current);
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  const leaving = LEAVING_STATUSES.includes(status as EmploymentStatus);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFields({});
    startTransition(async () => {
      const result = await changeTeacherStatusAction({
        id,
        status: status as EmploymentStatus,
        leavingDate: leaving ? date : "",
        reason,
      });
      if (!result.ok) {
        setError(result.message);
        setFields(result.fieldErrors ?? {});
        return;
      }
      toast.success("Employment status updated");
      setOpen(false);
      setReason("");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <ArrowRightLeft className="size-4" aria-hidden /> Change status
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change employment status</DialogTitle>
          <DialogDescription>
            {leaving
              ? "Employment ends: the teacher's login is suspended. Records are kept."
              : "The teacher's login stays (or becomes) active."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FormField id="ts-status" label="New status" required>
            <select id="ts-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
              {EMPLOYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {EMPLOYMENT_LABEL[s]}
                </option>
              ))}
            </select>
          </FormField>
          {leaving && (
            <FormField id="ts-date" label="Leaving date" required error={fields.leavingDate?.[0]}>
              <Input id="ts-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </FormField>
          )}
          <FormField id="ts-reason" label="Reason" required error={fields.reason?.[0]}>
            <Textarea id="ts-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <Button type="submit" className="w-full" disabled={pending || status === current}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Save status
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

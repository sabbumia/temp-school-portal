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
import { changeStudentStatusAction } from "./actions";
import { STUDENT_STATUSES } from "./schemas";
import { selectClass } from "./student-fields";

const label = (v: string) => v[0].toUpperCase() + v.slice(1);

export function StatusDialog({ id, current, today }: { id: string; current: string; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(current);
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  const leaving = status !== "active";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFields({});
    startTransition(async () => {
      const result = await changeStudentStatusAction({
        id,
        status: status as (typeof STUDENT_STATUSES)[number],
        effectiveDate: date,
        reason,
      });
      if (!result.ok) {
        setError(result.message);
        setFields(result.fieldErrors ?? {});
        return;
      }
      toast.success(`Status changed to ${status}`);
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
          <DialogTitle>Change status</DialogTitle>
          <DialogDescription>
            {leaving
              ? "The student's login is suspended. Records and history are kept."
              : "The student's login is reactivated."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FormField id="st-status" label="New status" required>
            <select id="st-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
              {STUDENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="st-date" label="Effective date" required error={fields.effectiveDate?.[0]}>
            <Input id="st-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </FormField>
          <FormField id="st-reason" label="Reason" required error={fields.reason?.[0]}>
            <Textarea id="st-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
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

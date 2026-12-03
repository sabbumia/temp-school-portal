"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { changeSectionAction } from "./actions";
import type { SectionOption } from "./placement-fields";
import { selectClass } from "./student-fields";

export function SectionDialog({
  id,
  currentSectionId,
  sections,
}: {
  id: string;
  currentSectionId: string | null;
  sections: SectionOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sectionId, setSectionId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const title = currentSectionId ? "Change section" : "Place in section";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await changeSectionAction({ id, sectionId });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      toast.success(`Moved. New roll number: ${result.data.rollNo}`);
      setOpen(false);
      setSectionId("");
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Shuffle className="size-4" aria-hidden /> {title}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            The student gets the next free roll number in the new section. The move is recorded in the history.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FormField id="sec-pick" label="Section" required>
            <select id="sec-pick" className={selectClass} value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              <option value="">Choose a section</option>
              {sections
                .filter((s) => s.id !== currentSectionId)
                .map((s) => (
                  <option key={s.id} value={s.id} disabled={s.free !== null && s.free <= 0}>
                    {s.label}
                    {s.free !== null ? (s.free <= 0 ? " (full)" : ` (${s.free} free)`) : ""}
                  </option>
                ))}
            </select>
          </FormField>
          <Button type="submit" className="w-full" disabled={pending || !sectionId}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Move student
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

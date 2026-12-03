"use client";

import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { archiveStudentAction, restoreStudentAction } from "./actions";

export function ArchiveButton({ id, name, archived }: { id: string; name: string; archived: boolean }) {
  const router = useRouter();
  if (archived) {
    return (
      <ConfirmDialog
        trigger={
          <Button variant="outline">
            <ArchiveRestore className="size-4" aria-hidden /> Restore
          </Button>
        }
        title={`Restore ${name}?`}
        description="The record returns to the student list. The student's login stays suspended until you change the status to active."
        confirmLabel="Restore"
        requireReason
        onConfirm={async (reason) => {
          const result = await restoreStudentAction({ id, reason });
          if (!result.ok) return result.message;
          toast.success("Student restored");
          router.refresh();
        }}
      />
    );
  }
  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive">
          <Archive className="size-4" aria-hidden /> Archive
        </Button>
      }
      title={`Archive ${name}?`}
      description="The record is hidden from lists and the login is suspended. Nothing is deleted, and you can restore it later."
      confirmLabel="Archive student"
      destructive
      requireReason
      onConfirm={async (reason) => {
        const result = await archiveStudentAction({ id, reason });
        if (!result.ok) return result.message;
        toast.success("Student archived");
        router.refresh();
      }}
    />
  );
}

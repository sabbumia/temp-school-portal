"use client";

import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { archiveTeacherAction, restoreTeacherAction } from "./actions";

export function TeacherArchiveButton({ id, name, archived }: { id: string; name: string; archived: boolean }) {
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
        description="The record returns to the teacher list. The login stays suspended until you change the employment status."
        confirmLabel="Restore"
        requireReason
        onConfirm={async (reason) => {
          const result = await restoreTeacherAction({ id, reason });
          if (!result.ok) return result.message;
          toast.success("Teacher restored");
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
      confirmLabel="Archive teacher"
      destructive
      requireReason
      onConfirm={async (reason) => {
        const result = await archiveTeacherAction({ id, reason });
        if (!result.ok) return result.message;
        toast.success("Teacher archived");
        router.refresh();
      }}
    />
  );
}

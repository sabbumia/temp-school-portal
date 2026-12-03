"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CredentialSlip } from "@/components/shared/credential-slip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { reactivateUserAction, resetPasswordAction, suspendUserAction } from "./actions";

export function UserActions({
  userId,
  username,
  status,
  isSelf,
}: {
  userId: string;
  username: string;
  status: string;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [slip, setSlip] = useState<{ username: string; password: string } | null>(null);

  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmDialog
        trigger={
          <Button variant="outline">
            <KeyRound className="size-4" aria-hidden /> Reset password
          </Button>
        }
        title={`Reset password for ${username}?`}
        description="A new temporary password is created and shown once. Every device of this user is signed out and a password change is forced at the next sign-in."
        confirmLabel="Reset password"
        requireReason
        onConfirm={async (reason) => {
          const result = await resetPasswordAction({ userId, reason });
          if (!result.ok) return result.message;
          setSlip({ username: result.data.username, password: result.data.temporaryPassword });
          router.refresh();
        }}
      />

      {status === "suspended" ? (
        <ConfirmDialog
          trigger={
            <Button variant="outline">
              <UserCheck className="size-4" aria-hidden /> Reactivate
            </Button>
          }
          title={`Reactivate ${username}?`}
          description="The user will be able to sign in again."
          confirmLabel="Reactivate"
          requireReason
          onConfirm={async (reason) => {
            const result = await reactivateUserAction({ userId, reason });
            if (!result.ok) return result.message;
            toast.success("Account reactivated");
            router.refresh();
          }}
        />
      ) : (
        !isSelf && (
          <ConfirmDialog
            trigger={
              <Button variant="destructive">
                <UserX className="size-4" aria-hidden /> Suspend
              </Button>
            }
            title={`Suspend ${username}?`}
            description="The user is signed out everywhere and cannot sign in until you reactivate the account. Their records stay intact."
            confirmLabel="Suspend account"
            destructive
            requireReason
            onConfirm={async (reason) => {
              const result = await suspendUserAction({ userId, reason });
              if (!result.ok) return result.message;
              toast.success("Account suspended");
              router.refresh();
            }}
          />
        )
      )}

      <Dialog open={slip !== null} onOpenChange={(open) => !open && setSlip(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Password reset</DialogTitle>
            <DialogDescription>Give this slip to the user. It cannot be shown again.</DialogDescription>
          </DialogHeader>
          {slip && <CredentialSlip username={slip.username} password={slip.password} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

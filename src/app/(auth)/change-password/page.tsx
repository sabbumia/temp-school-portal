import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { getCurrentUser } from "@/lib/current-user";
import { MIN_LENGTH } from "@/lib/password-policy";

export const metadata: Metadata = { title: "Change password" };

async function ChangePasswordContent() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const minLength = user.role === "student" ? MIN_LENGTH.student : MIN_LENGTH.staff;
  return (
    <>
      <CardDescription>
        {user.mustChangePassword
          ? "Choose a new password before you continue."
          : "Choose a new password. Other devices will be signed out."}
      </CardDescription>
      <div className="mt-4">
        <ChangePasswordForm minLength={minLength} />
      </div>
    </>
  );
}

export default function ChangePasswordPage() {
  return (
    <Card className="panel-shadow rounded-2xl ring-1 ring-primary/10 [--card-spacing:--spacing(6)]">
      <CardHeader>
        <CardTitle className="text-2xl font-semibold tracking-tight">Change password</CardTitle>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <ChangePasswordContent />
        </Suspense>
      </CardContent>
    </Card>
  );
}

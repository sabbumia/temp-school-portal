import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginForm } from "@/features/auth/login-form";
import { getCurrentUser } from "@/lib/current-user";

export const metadata: Metadata = { title: "Sign in" };

/** Signed-in users go straight to their dashboard. Runs at request time. */
async function RedirectIfSignedIn() {
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/change-password" : "/dashboard");
  return null;
}

export default function LoginPage() {
  return (
    <Card className="panel-shadow rounded-2xl ring-1 ring-primary/10 [--card-spacing:--spacing(6)]">
      <CardHeader>
        <CardTitle className="text-2xl font-semibold tracking-tight">Welcome back</CardTitle>
        <CardDescription>Sign in with the username given to you by the school office.</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={null}>
          <RedirectIfSignedIn />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <LoginForm />
        </Suspense>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Forgot your password? Ask the school office to reset it.
        </p>
      </CardContent>
    </Card>
  );
}

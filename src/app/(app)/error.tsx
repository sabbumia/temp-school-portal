"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/empty-state";

/** Route error boundary: retry plus a reference ID (blueprint 10.4). Details stay in server logs. */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg py-10">
      <ErrorState
        description="We could not load this page. Please try again. If it keeps happening, tell the school office."
        reference={error.digest}
        action={<Button onClick={reset}>Try again</Button>}
      />
    </div>
  );
}

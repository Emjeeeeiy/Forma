"use client";

import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-danger/40 bg-danger/5 px-6 py-12 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-surface-2 text-danger">
        <TriangleAlert className="size-6" aria-hidden />
      </div>
      <h2 className="text-base font-semibold text-foreground">Something went wrong</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">
        {error.message || "An unexpected error occurred. Please try again."}
      </p>
      <Button variant="secondary" className="mt-5" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

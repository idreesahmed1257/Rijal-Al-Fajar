"use client";

import React from "react";
import { ErrorState } from "@/components/ui/ErrorState";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-6">
      <ErrorState
        title="Something went wrong"
        message="We could not load this page right now. Check your connection and try again."
        onRetry={reset}
      />
    </div>
  );
}

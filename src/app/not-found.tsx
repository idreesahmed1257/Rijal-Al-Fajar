import React from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";

export default function NotFoundPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center bg-canvas px-4">
      <Card className="w-full max-w-sm py-10 px-5 text-center space-y-3">
        <h1 className="text-lg font-bold text-ink">Page not found</h1>
        <p className="text-sm text-ink-muted">
          The page you are looking for does not exist.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center min-h-11 px-5 rounded-[var(--radius-control)] bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
        >
          Go to Dashboard
        </Link>
      </Card>
    </main>
  );
}

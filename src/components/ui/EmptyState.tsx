import React from "react";
import { Card } from "@/components/ui/Card";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <Card className="py-10 px-5 text-center flex flex-col items-center gap-3">
      <div className="h-12 w-12 rounded-full bg-surface-subtle text-brand flex items-center justify-center">
        {icon}
      </div>
      <div className="space-y-1 max-w-xs">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="text-sm text-ink-muted leading-relaxed">{description}</p>
      </div>
      {action ? <div className="pt-2">{action}</div> : null}
    </Card>
  );
}

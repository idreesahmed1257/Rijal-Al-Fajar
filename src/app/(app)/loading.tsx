import React from "react";

export default function AppLoading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="h-24 rounded-[var(--radius-card)] bg-surface border border-line" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-20 rounded-[var(--radius-card)] bg-surface border border-line" />
        <div className="h-20 rounded-[var(--radius-card)] bg-surface border border-line" />
        <div className="h-20 rounded-[var(--radius-card)] bg-surface border border-line" />
        <div className="h-20 rounded-[var(--radius-card)] bg-surface border border-line" />
      </div>
      <div className="h-40 rounded-[var(--radius-card)] bg-surface border border-line" />
    </div>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/weekly", label: "Weekly" },
  { href: "/monthly", label: "Monthly" },
] as const;

export function ReportTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Reports"
      className="grid grid-cols-2 gap-1 rounded-[var(--radius-control)] border border-line bg-surface-subtle p-1"
    >
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center justify-center min-h-10 rounded-lg text-sm font-semibold transition-colors ${
              active
                ? "bg-surface text-brand shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

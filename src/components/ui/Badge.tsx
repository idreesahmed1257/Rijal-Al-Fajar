import React from "react";

type BadgeTone = "present" | "absent" | "unmarked" | "brand" | "gold";

interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  present: "bg-present-soft text-present border border-present/20",
  absent: "bg-absent-soft text-absent border border-absent/20",
  unmarked: "bg-unmarked-soft text-unmarked border border-unmarked/20",
  brand: "bg-brand/10 text-brand border border-brand/20",
  gold: "bg-gold/15 text-ink border border-gold/30",
};

export function Badge({
  tone = "unmarked",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

import React from "react";
import { Flame } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { MIN_STREAK_DAYS } from "@/services/attendance-stats";

export function StreakBadge({ days }: { days: number }) {
  if (days < MIN_STREAK_DAYS) return null;
  return (
    <Badge tone="gold" className="w-fit px-2 tabular-nums">
      <Flame className="h-3 w-3 text-gold" aria-hidden="true" />
      <span aria-hidden="true">{days}</span>
      <span className="sr-only">{days}-day streak</span>
    </Badge>
  );
}

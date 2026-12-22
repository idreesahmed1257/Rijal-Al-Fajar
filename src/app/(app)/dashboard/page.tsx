import React from "react";
import Link from "next/link";
import {
  CheckSquare,
  UserPlus,
  CalendarDays,
  Check,
  X,
  Clock,
  Users,
  ArrowRight,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { getCurrentAdmin } from "@/lib/auth/session";
import { getDashboardSummary } from "@/services/dashboard.service";
import {
  formatDateKeyFull,
  formatDateKeyShort,
  WEEKDAY_SHORT_LABELS,
} from "@/lib/dates/timezone";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { GeometricPattern } from "@/components/ui/GeometricPattern";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [admin, summary] = await Promise.all([
    getCurrentAdmin(),
    getDashboardSummary(),
  ]);

  const { todayDateKey, todayCounts, weekly, recentActivity } = summary;
  const isAdmin = Boolean(admin);

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl bg-brand-dark text-white px-4 py-4 shadow-sm">
        <GeometricPattern className="absolute inset-0 text-white/10 pointer-events-none" />
        <div className="relative flex items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-xs font-medium text-sage">
              {APP_CONFIG.greeting}
              {admin ? `, ${admin.name.split(" ")[0]}` : ""}
            </p>
            <h1 className="text-lg font-bold tracking-tight">
              {formatDateKeyFull(todayDateKey)}
            </h1>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-sage shrink-0">
            Fajr
          </span>
        </div>
      </section>

      <section
        aria-label="Today's attendance summary"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
      >
        <Card className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-medium">Active Students</span>
            <Users className="h-4 w-4 text-brand" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums">
            {todayCounts.total}
          </p>
        </Card>

        <Card className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-present">
            <span className="text-xs font-medium">Present Today</span>
            <Check className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-present tabular-nums">
            {todayCounts.present}
          </p>
        </Card>

        <Card className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-absent">
            <span className="text-xs font-medium">Absent Today</span>
            <X className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-absent tabular-nums">
            {todayCounts.absent}
          </p>
        </Card>

        <Card className="p-3.5 space-y-1">
          <div className="flex items-center justify-between text-unmarked">
            <span className="text-xs font-medium">Unmarked Today</span>
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-unmarked tabular-nums">
            {todayCounts.unmarked}
          </p>
        </Card>
      </section>

      <section aria-label="Quick actions" className="space-y-2.5">
        <Link
          href="/attendance"
          className="w-full inline-flex items-center justify-center gap-2 min-h-13 px-5 rounded-[var(--radius-control)] bg-brand text-white text-base font-semibold hover:bg-brand-hover active:bg-brand-dark transition-colors shadow-xs"
        >
          <CheckSquare className="h-5 w-5" aria-hidden="true" />
          <span>
            {isAdmin ? "Mark Today's Attendance" : "View Today's Attendance"}
          </span>
        </Link>

        {isAdmin ? (
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href="/students/new"
              className="inline-flex items-center justify-center gap-2 min-h-11 px-3 rounded-[var(--radius-control)] bg-surface border border-line text-sm font-semibold text-ink hover:bg-surface-subtle transition-colors"
            >
              <UserPlus className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
              <span className="truncate">Add Student</span>
            </Link>
            <Link
              href="/weekly"
              className="inline-flex items-center justify-center gap-2 min-h-11 px-3 rounded-[var(--radius-control)] bg-surface border border-line text-sm font-semibold text-ink hover:bg-surface-subtle transition-colors"
            >
              <CalendarDays className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
              <span className="truncate">View Weekly Report</span>
            </Link>
          </div>
        ) : (
          <Link
            href="/weekly"
            className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-[var(--radius-control)] bg-surface border border-line text-sm font-semibold text-ink hover:bg-surface-subtle transition-colors"
          >
            <CalendarDays className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
            <span>View Weekly Report</span>
          </Link>
        )}
      </section>

      <Card className="space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">This Week</h2>
            <p className="text-xs text-ink-muted">{weekly.weekRangeLabel}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-brand tabular-nums leading-none">
              {weekly.stats.groupPercentage !== null
                ? `${weekly.stats.groupPercentage}%`
                : "—"}
            </p>
            <p className="text-[11px] text-ink-muted mt-0.5">Marked rate</p>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekly.stats.dayCounts.map((day, index) => {
            const isToday = day.dateKey === todayDateKey;
            const totalMarked = day.present + day.absent;
            return (
              <Link
                key={day.dateKey}
                href={`/attendance?date=${day.dateKey}`}
                aria-label={`${WEEKDAY_SHORT_LABELS[index]} ${formatDateKeyShort(day.dateKey)}: ${day.present} present, ${day.absent} absent`}
                className={`flex flex-col items-center justify-center rounded-lg border py-2 px-1 text-center transition-colors min-h-15 ${
                  isToday
                    ? "border-brand bg-brand/8"
                    : day.isFuture
                      ? "border-line/60 bg-surface-subtle/40 opacity-60"
                      : "border-line bg-surface hover:bg-surface-subtle"
                }`}
              >
                <span className="text-[11px] font-semibold text-ink-muted">
                  {WEEKDAY_SHORT_LABELS[index]}
                </span>
                <span className="text-sm font-bold text-ink tabular-nums mt-0.5">
                  {day.isFuture ? "·" : totalMarked > 0 ? day.present : "—"}
                </span>
                <span className="text-[10px] text-ink-muted leading-none">
                  {day.isFuture ? "" : totalMarked > 0 ? `/${totalMarked}` : ""}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-line text-xs text-ink-muted">
          <span>
            {weekly.stats.totalPresent} present · {weekly.stats.totalAbsent}{" "}
            absent · {weekly.stats.totalUnmarked} unmarked
          </span>
          <Link
            href="/weekly"
            className="inline-flex items-center gap-1 font-semibold text-brand hover:underline shrink-0"
          >
            <span>Details</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Card>

      {isAdmin && recentActivity.length > 0 ? (
        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-ink">Recent Updates</h2>
          <ul className="divide-y divide-line">
            {recentActivity.map((item) => (
              <li
                key={item.id}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">
                    {item.studentName}
                  </p>
                  {item.studentAddress ? (
                    <p className="text-xs font-medium text-ink-muted truncate">
                      {item.studentAddress}
                    </p>
                  ) : null}
                  <p className="text-xs text-ink-muted/85 truncate">
                    {formatDateKeyShort(item.dateKey)} · by {item.updatedByName}
                  </p>
                </div>
                <Badge tone={item.status === "present" ? "present" : "absent"}>
                  {item.status === "present" ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <X className="h-3 w-3" aria-hidden="true" />
                  )}
                  {item.status === "present" ? "Present" : "Absent"}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

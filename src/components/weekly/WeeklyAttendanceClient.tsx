"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Minus,
  CalendarDays,
  UserPlus,
  Share2,
} from "lucide-react";
import type { WeeklyAttendanceResponse } from "@/services/attendance.service";
import {
  formatDateKeyShort,
  WEEKDAY_SHORT_LABELS,
  WEEKDAY_SINGLE_LABELS,
} from "@/lib/dates/timezone";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import {
  renderWeeklyAttendancePng,
  shareOrDownloadPng,
} from "@/lib/export/attendance-png";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { useToast } from "@/components/ui/ToastProvider";

interface WeeklyAttendanceClientProps {
  initialData: WeeklyAttendanceResponse;
  canEdit: boolean;
}

export function WeeklyAttendanceClient({
  initialData,
  canEdit,
}: WeeklyAttendanceClientProps) {
  const { showToast } = useToast();
  const [data, setData] = useState<WeeklyAttendanceResponse>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  async function loadWeek(weekStartKey: string) {
    setLoading(true);
    setError(null);
    try {
      const next = await apiRequest<WeeklyAttendanceResponse>(
        `/api/attendance/weekly?weekStart=${encodeURIComponent(weekStartKey)}`
      );
      setData(next);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (next.isCurrentWeek) {
          url.searchParams.delete("weekStart");
        } else {
          url.searchParams.set("weekStart", next.weekStart);
        }
        window.history.replaceState({}, "", url.toString());
      }
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? err.message
          : "Could not load weekly attendance."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleExportPng() {
    setExporting(true);
    try {
      const blob = await renderWeeklyAttendancePng(data);
      const outcome = await shareOrDownloadPng(
        blob,
        `fajr-weekly-${data.weekStart}.png`,
        `Fajr Weekly Attendance — ${data.weekRangeLabel}`
      );
      if (outcome === "downloaded") {
        showToast("Weekly attendance PNG downloaded.", "success");
      }
    } catch {
      showToast("Could not export weekly PNG. Please try again.", "error");
    } finally {
      setExporting(false);
    }
  }

  const hasMarkedRecords =
    data.stats.totalPresent + data.stats.totalAbsent > 0;

  return (
    <div className="space-y-4">
      <Card className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadWeek(data.previousWeekStart)}
            aria-label="Previous week"
            className="inline-flex items-center justify-center h-11 w-11 rounded-[var(--radius-control)] border border-line bg-surface text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex-1 min-w-0 text-center">
            <h1 className="text-sm sm:text-base font-bold text-ink truncate">
              {data.weekRangeLabel}
            </h1>
            <div className="mt-1 flex items-center justify-center gap-2">
              {data.isCurrentWeek ? (
                <Badge tone="brand">This Week</Badge>
              ) : (
                <button
                  type="button"
                  onClick={() => void loadWeek(data.todayDateKey)}
                  className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                >
                  Jump to Current Week
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadWeek(data.nextWeekStart)}
            aria-label="Next week"
            className="inline-flex items-center justify-center h-11 w-11 rounded-[var(--radius-control)] border border-line bg-surface text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 pt-2 border-t border-line text-center">
          <div>
            <p className="text-lg font-bold text-brand tabular-nums">
              {data.stats.groupPercentage !== null
                ? `${data.stats.groupPercentage}%`
                : "—"}
            </p>
            <p className="text-[11px] text-ink-muted">Overall</p>
          </div>
          <div>
            <p className="text-lg font-bold text-present tabular-nums">
              {data.stats.totalPresent}
            </p>
            <p className="text-[11px] text-ink-muted">Present</p>
          </div>
          <div>
            <p className="text-lg font-bold text-absent tabular-nums">
              {data.stats.totalAbsent}
            </p>
            <p className="text-[11px] text-ink-muted">Absent</p>
          </div>
          <div>
            <p className="text-lg font-bold text-unmarked tabular-nums">
              {data.stats.totalUnmarked}
            </p>
            <p className="text-[11px] text-ink-muted">Unmarked</p>
          </div>
        </div>
      </Card>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadWeek(data.weekStart)} />
      ) : loading ? (
        <div className="space-y-2.5 animate-pulse" aria-busy="true">
          <div className="h-24 rounded-[var(--radius-card)] bg-surface border border-line" />
          <div className="h-24 rounded-[var(--radius-card)] bg-surface border border-line" />
          <div className="h-24 rounded-[var(--radius-card)] bg-surface border border-line" />
        </div>
      ) : data.stats.students.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
          title="No students to show"
          description={
            canEdit
              ? "Add active students to track their Monday through Sunday attendance."
              : "No students have been added yet."
          }
          action={
            canEdit ? (
              <Link
                href="/students/new"
                className="inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-[var(--radius-control)] bg-brand text-white text-sm font-semibold hover:bg-brand-hover"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Add Student</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          {!hasMarkedRecords ? (
            <Card className="bg-surface-subtle/60 border-dashed text-center py-4 px-4">
              <p className="text-sm font-medium text-ink">
                No attendance has been marked for this week yet.
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                {canEdit
                  ? "Tap any day below to open and record attendance for that date."
                  : "Attendance will appear here once marked by an administrator."}
              </p>
            </Card>
          ) : null}

          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted px-0.5">
            <span>
              {canEdit
                ? "Tap any day to inspect or update attendance."
                : "Mon–Sun weekly attendance overview."}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={exporting}
              onClick={() => void handleExportPng()}
              className="shrink-0"
            >
              <Share2 className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{exporting ? "Exporting…" : "Share PNG"}</span>
            </Button>
          </div>

          <div className="space-y-2.5 md:hidden">
            {data.stats.students.map((student) => (
              <Card key={student.studentId} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="font-semibold text-base text-ink break-words">
                        {student.name}
                      </h2>
                      {!student.isActive ? (
                        <Badge tone="unmarked">Inactive</Badge>
                      ) : null}
                    </div>
                    {student.address ? (
                      <p className="text-xs font-medium text-ink-muted truncate">
                        {student.address}
                      </p>
                    ) : null}
                    <p className="text-xs text-ink-muted mt-0.5">
                      <span className="text-present font-semibold">
                        {student.presentDays}P
                      </span>{" "}
                      ·{" "}
                      <span className="text-absent font-semibold">
                        {student.absentDays}A
                      </span>{" "}
                      ·{" "}
                      <span className="text-unmarked">
                        {student.unmarkedDays}U
                      </span>
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-lg font-bold text-ink tabular-nums">
                      {student.attendancePercentage !== null
                        ? `${student.attendancePercentage}%`
                        : "—"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {student.days.map((cell, index) => {
                    const statusLabel =
                      cell.status === "present"
                        ? "Present"
                        : cell.status === "absent"
                          ? "Absent"
                          : cell.isFuture
                            ? "Upcoming"
                            : "Unmarked";
                    return (
                      <Link
                        key={cell.dateKey}
                        href={`/attendance?date=${cell.dateKey}`}
                        aria-label={`${student.name}, ${WEEKDAY_SHORT_LABELS[index]} ${formatDateKeyShort(cell.dateKey)}: ${statusLabel}`}
                        className={`flex flex-col items-center justify-center rounded-lg border min-h-12 py-1.5 transition-colors ${
                          cell.status === "present"
                            ? "bg-present-soft border-present/30 text-present"
                            : cell.status === "absent"
                              ? "bg-absent-soft border-absent/30 text-absent"
                              : cell.isFuture || !cell.isExpected
                                ? "bg-surface-subtle/40 border-line/60 text-ink-muted/50"
                                : "bg-unmarked-soft border-unmarked/20 text-unmarked"
                        }`}
                      >
                        <span className="text-[10px] font-semibold leading-none">
                          {WEEKDAY_SINGLE_LABELS[index]}
                        </span>
                        <span className="mt-1">
                          {cell.status === "present" ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : cell.status === "absent" ? (
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>

          <Card padded={false} className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle/60 text-left text-xs font-semibold text-ink-muted">
                    <th className="py-3 pl-4 pr-3">Student</th>
                    {data.weekDateKeys.map((dateKey, idx) => (
                      <th key={dateKey} className="py-3 px-1.5 text-center">
                        <Link
                          href={`/attendance?date=${dateKey}`}
                          className="inline-flex flex-col items-center hover:text-brand"
                        >
                          <span>{WEEKDAY_SHORT_LABELS[idx]}</span>
                          <span className="text-[10px] font-normal">
                            {formatDateKeyShort(dateKey)}
                          </span>
                        </Link>
                      </th>
                    ))}
                    <th className="py-3 px-2 text-center">P / A / U</th>
                    <th className="py-3 pl-2 pr-4 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.stats.students.map((student) => (
                    <tr key={student.studentId} className="hover:bg-surface-subtle/30">
                      <td className="py-3 pl-4 pr-3 font-medium text-ink">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span>{student.name}</span>
                            {!student.isActive ? (
                              <Badge tone="unmarked">Inactive</Badge>
                            ) : null}
                          </div>
                          {student.address ? (
                            <p className="text-xs font-normal text-ink-muted">
                              {student.address}
                            </p>
                          ) : null}
                        </div>
                      </td>
                      {student.days.map((cell, index) => (
                        <td key={cell.dateKey} className="py-2 px-1.5 text-center">
                          <Link
                            href={`/attendance?date=${cell.dateKey}`}
                            aria-label={`${student.name}, ${WEEKDAY_SHORT_LABELS[index]}: ${cell.status}`}
                            className={`inline-flex items-center justify-center h-9 w-9 rounded-lg border transition-colors ${
                              cell.status === "present"
                                ? "bg-present-soft border-present/30 text-present"
                                : cell.status === "absent"
                                  ? "bg-absent-soft border-absent/30 text-absent"
                                  : cell.isFuture || !cell.isExpected
                                    ? "bg-surface-subtle/40 border-line/60 text-ink-muted/40"
                                    : "bg-unmarked-soft border-unmarked/20 text-unmarked"
                            }`}
                          >
                            {cell.status === "present" ? (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            ) : cell.status === "absent" ? (
                              <X className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Minus className="h-4 w-4" aria-hidden="true" />
                            )}
                          </Link>
                        </td>
                      ))}
                      <td className="py-3 px-2 text-center text-xs tabular-nums whitespace-nowrap">
                        <span className="text-present font-semibold">
                          {student.presentDays}
                        </span>
                        {" / "}
                        <span className="text-absent font-semibold">
                          {student.absentDays}
                        </span>
                        {" / "}
                        <span className="text-unmarked">
                          {student.unmarkedDays}
                        </span>
                      </td>
                      <td className="py-3 pl-2 pr-4 text-right font-bold text-ink tabular-nums">
                        {student.attendancePercentage !== null
                          ? `${student.attendancePercentage}%`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

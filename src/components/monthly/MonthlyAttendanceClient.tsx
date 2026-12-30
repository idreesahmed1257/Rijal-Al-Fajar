"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  Share2,
} from "lucide-react";
import type { MonthlyAttendanceResponse } from "@/services/attendance.service";
import { formatDateKeyShort } from "@/lib/dates/timezone";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import { buildMonthlyAttendanceCsv } from "@/lib/export/attendance-csv";
import {
  renderMonthlyAttendancePng,
  shareOrDownloadPng,
} from "@/lib/export/attendance-png";
import { downloadBlob } from "@/lib/export/download";
import { ReportTabs } from "@/components/navigation/ReportTabs";
import { Badge } from "@/components/ui/Badge";
import { StreakBadge } from "@/components/ui/StreakBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DragScroll } from "@/components/ui/DragScroll";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { useToast } from "@/components/ui/ToastProvider";

interface MonthlyAttendanceClientProps {
  initialData: MonthlyAttendanceResponse;
  showAddress: boolean;
}

const NAV_BUTTON =
  "inline-flex items-center justify-center h-11 w-11 rounded-[var(--radius-control)] border border-line bg-surface text-ink hover:bg-surface-subtle cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed";

const HEAD_CELL =
  "h-10 bg-surface-subtle border-b border-line font-semibold text-center";

export function MonthlyAttendanceClient({
  initialData,
  showAddress,
}: MonthlyAttendanceClientProps) {
  const { showToast } = useToast();
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const { stats } = data;
  const isCurrentMonth = data.monthKey === data.currentMonthKey;

  async function loadMonth(monthKey: string) {
    setLoading(true);
    setError(null);
    try {
      const next = await apiRequest<MonthlyAttendanceResponse>(
        `/api/attendance/monthly?month=${encodeURIComponent(monthKey)}`
      );
      setData(next);
      const url = new URL(window.location.href);
      if (next.monthKey === next.currentMonthKey) {
        url.searchParams.delete("month");
      } else {
        url.searchParams.set("month", next.monthKey);
      }
      window.history.replaceState({}, "", url.toString());
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? err.message
          : "Could not load monthly attendance."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleExportPng() {
    setExporting(true);
    try {
      const outcome = await shareOrDownloadPng(
        await renderMonthlyAttendancePng(data),
        `fajr-monthly-${data.monthKey}.png`,
        `Fajr Monthly Attendance — ${data.monthLabel}`
      );
      if (outcome === "downloaded") {
        showToast("Monthly attendance PNG downloaded.", "success");
      }
    } catch {
      showToast("Could not export monthly PNG. Please try again.", "error");
    } finally {
      setExporting(false);
    }
  }

  function handleExportCsv() {
    try {
      downloadBlob(
        new Blob([buildMonthlyAttendanceCsv(data)], {
          type: "text/csv;charset=utf-8",
        }),
        `fajr-monthly-${data.monthKey}.csv`
      );
      showToast("Monthly attendance CSV downloaded.", "success");
    } catch {
      showToast("Could not export monthly CSV. Please try again.", "error");
    }
  }

  return (
    <div className="space-y-4">
      <ReportTabs />

      <Card className="p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadMonth(data.previousMonthKey)}
            aria-label="Previous month"
            className={NAV_BUTTON}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex-1 min-w-0 text-center">
            <h1 className="text-base font-bold text-ink truncate">
              {data.monthLabel}
            </h1>
            <div className="mt-1 flex justify-center">
              {isCurrentMonth ? (
                <Badge tone="brand">This Month</Badge>
              ) : (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void loadMonth(data.currentMonthKey)}
                  className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                >
                  Jump to Current Month
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={loading || data.monthKey >= data.currentMonthKey}
            onClick={() => void loadMonth(data.nextMonthKey)}
            aria-label="Next month"
            className={NAV_BUTTON}
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="pt-2.5 border-t border-line text-center text-xs font-semibold text-ink-muted">
          <span className="text-brand">
            {stats.groupPercentage !== null ? `${stats.groupPercentage}%` : "—"}{" "}
            overall
          </span>
          {" · "}
          <span className="text-present">{stats.totalPresent} present</span>
          {" · "}
          <span className="text-absent">{stats.totalAbsent} absent</span>
        </p>
      </Card>

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => void loadMonth(data.monthKey)}
        />
      ) : loading ? (
        <div className="space-y-2.5 animate-pulse" aria-busy="true">
          <div className="h-64 rounded-[var(--radius-card)] bg-surface border border-line" />
          <div className="h-24 rounded-[var(--radius-card)] bg-surface border border-line" />
        </div>
      ) : stats.students.length === 0 ? (
        <EmptyState
          icon={<CalendarRange className="h-6 w-6" aria-hidden="true" />}
          title="No attendance this month"
          description="Students appear here once they have been marked Present at least once in the month."
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 px-0.5">
            <p className="text-xs text-ink-muted">
              {stats.students.length} student
              {stats.students.length === 1 ? "" : "s"}
              {data.hiddenStudentCount > 0
                ? ` · ${data.hiddenStudentCount} who never came hidden`
                : ""}
            </p>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={handleExportCsv}
                aria-label="Download CSV"
              >
                <Download className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>CSV</span>
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={exporting}
                onClick={() => void handleExportPng()}
              >
                <Share2 className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>{exporting ? "Exporting…" : "Share PNG"}</span>
              </Button>
            </div>
          </div>

          <Card padded={false} className="overflow-hidden">
            <DragScroll label={`Attendance sheet for ${data.monthLabel}`}>
              <table className="border-separate border-spacing-0 text-sm">
                <thead>
                  <tr className="text-xs text-ink-muted">
                    {showAddress ? (
                      <th scope="col" className={`${HEAD_CELL} px-3 text-left`}>
                        Address
                      </th>
                    ) : null}
                    <th
                      scope="col"
                      className={`${HEAD_CELL} sticky left-0 z-10 px-3 text-left border-r`}
                    >
                      Name
                    </th>
                    {stats.dayCounts.map((day, index) => (
                      <th key={day.dateKey} scope="col" className={HEAD_CELL}>
                        {day.isFuture ? (
                          <span className="opacity-50">{index + 1}</span>
                        ) : (
                          <Link
                            href={`/attendance?date=${day.dateKey}`}
                            aria-label={`Open ${formatDateKeyShort(day.dateKey)}`}
                            className={`flex h-10 w-8 items-center justify-center hover:text-brand ${
                              day.dateKey === data.todayDateKey
                                ? "text-brand underline underline-offset-4"
                                : ""
                            }`}
                          >
                            {index + 1}
                          </Link>
                        )}
                      </th>
                    ))}
                    <th
                      scope="col"
                      className={`${HEAD_CELL} sticky right-0 z-10 px-2.5 border-l`}
                    >
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stats.students.map((student) => (
                    <tr key={student.studentId}>
                      {showAddress ? (
                        <td className="border-b border-line px-3 text-xs text-ink-muted whitespace-nowrap">
                          {student.address}
                        </td>
                      ) : null}
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-surface border-b border-r border-line px-3 py-2 min-w-28 max-w-40 text-left text-[13px] font-semibold leading-tight text-ink break-words"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="min-w-0">{student.name}</span>
                          <span className="shrink-0">
                            <StreakBadge days={student.streak} />
                          </span>
                        </div>
                      </th>
                      {student.days.map((cell) => (
                        <td
                          key={cell.dateKey}
                          className={`h-10 w-8 min-w-8 border-b border-r border-line/60 text-center font-bold ${
                            cell.status === "present"
                              ? "bg-present-soft text-present"
                              : cell.status === "absent"
                                ? "bg-absent-soft text-absent"
                                : ""
                          }`}
                        >
                          {cell.status === "present"
                            ? "✓"
                            : cell.status === "absent"
                              ? "✕"
                              : ""}
                        </td>
                      ))}
                      <td className="sticky right-0 z-10 bg-surface border-b border-l border-line px-2.5 text-center text-base font-bold text-brand tabular-nums">
                        {student.presentDays}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </DragScroll>
          </Card>
        </>
      )}
    </div>
  );
}

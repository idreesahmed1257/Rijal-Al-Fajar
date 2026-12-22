"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Calendar,
  CheckCheck,
  Users,
  UserPlus,
  Loader2,
  Share2,
  Minus,
} from "lucide-react";
import type {
  DailyAttendanceResponse,
  DailyAttendanceRow,
} from "@/services/attendance.service";
import {
  addDaysToDateKey,
  formatDateKeyLong,
  isValidDateKey,
} from "@/lib/dates/timezone";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import {
  renderDailyAttendancePng,
  shareOrDownloadPng,
} from "@/lib/export/attendance-png";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface DailyAttendanceClientProps {
  initialData: DailyAttendanceResponse;
  canEdit: boolean;
}

export function DailyAttendanceClient({
  initialData,
  canEdit,
}: DailyAttendanceClientProps) {
  const { showToast } = useToast();
  const [data, setData] = useState<DailyAttendanceResponse>(initialData);
  const [loadingDate, setLoadingDate] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingStudentIds, setSavingStudentIds] = useState<Set<string>>(
    () => new Set()
  );
  const inFlightRef = useRef<Set<string>>(new Set());
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activeRows = useMemo(
    () => data.rows.filter((row) => row.studentIsActive),
    [data.rows]
  );

  const liveCounts = useMemo(() => {
    const total = activeRows.length;
    let present = 0;
    let absent = 0;
    for (const row of activeRows) {
      if (row.status === "present") present += 1;
      else if (row.status === "absent") absent += 1;
    }
    return {
      total,
      present,
      absent,
      unmarked: Math.max(0, total - present - absent),
    };
  }, [activeRows]);

  const allActivePresent =
    activeRows.length > 0 && liveCounts.present === activeRows.length;

  async function loadDate(targetDateKey: string) {
    if (!isValidDateKey(targetDateKey)) return;
    setLoadingDate(true);
    setLoadError(null);
    try {
      const next = await apiRequest<DailyAttendanceResponse>(
        `/api/attendance?date=${encodeURIComponent(targetDateKey)}`
      );
      setData(next);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        if (targetDateKey === next.todayDateKey) {
          url.searchParams.delete("date");
        } else {
          url.searchParams.set("date", targetDateKey);
        }
        window.history.replaceState({}, "", url.toString());
      }
    } catch (err) {
      setLoadError(
        err instanceof ClientApiError
          ? err.message
          : "Could not load attendance for this date."
      );
    } finally {
      setLoadingDate(false);
    }
  }

  async function handleMarkStatus(
    row: DailyAttendanceRow,
    nextStatus: "present" | "absent"
  ) {
    if (!canEdit) return;
    if (row.status === nextStatus) {
      return;
    }
    if (inFlightRef.current.has(row.studentId)) {
      return;
    }

    inFlightRef.current.add(row.studentId);
    setSavingStudentIds((prev) => new Set(prev).add(row.studentId));

    const previousRow = { ...row };
    setData((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.studentId === row.studentId ? { ...r, status: nextStatus } : r
      ),
    }));

    try {
      const result = await apiRequest<{
        record: {
          studentId: string;
          dateKey: string;
          status: "present" | "absent";
          updatedByName: string;
          updatedAt: string;
        };
      }>("/api/attendance", {
        method: "PUT",
        body: JSON.stringify({
          studentId: row.studentId,
          dateKey: data.dateKey,
          status: nextStatus,
        }),
      });

      setData((prev) => ({
        ...prev,
        rows: prev.rows.map((r) =>
          r.studentId === row.studentId
            ? {
                ...r,
                status: result.record.status,
                updatedByName: result.record.updatedByName,
                updatedAt: result.record.updatedAt,
              }
            : r
        ),
      }));
    } catch (err) {
      setData((prev) => ({
        ...prev,
        rows: prev.rows.map((r) =>
          r.studentId === row.studentId ? previousRow : r
        ),
      }));
      showToast(
        err instanceof ClientApiError
          ? err.message
          : `Could not save attendance for ${row.studentName}.`,
        "error"
      );
    } finally {
      inFlightRef.current.delete(row.studentId);
      setSavingStudentIds((prev) => {
        const next = new Set(prev);
        next.delete(row.studentId);
        return next;
      });
    }
  }

  async function handleBulkMarkPresent() {
    if (!canEdit) return;
    setBulkSaving(true);
    try {
      await apiRequest<{ updatedCount: number; dateKey: string }>(
        "/api/attendance/bulk-present",
        {
          method: "POST",
          body: JSON.stringify({ dateKey: data.dateKey }),
        }
      );
      setConfirmBulkOpen(false);
      await loadDate(data.dateKey);
      showToast("All active students marked Present.", "success");
    } catch (err) {
      showToast(
        err instanceof ClientApiError
          ? err.message
          : "Could not mark all students present.",
        "error"
      );
    } finally {
      setBulkSaving(false);
    }
  }

  async function handleExportPng() {
    setExporting(true);
    try {
      const blob = await renderDailyAttendancePng({
        ...data,
        counts: liveCounts,
      });
      const outcome = await shareOrDownloadPng(
        blob,
        `fajr-attendance-${data.dateKey}.png`,
        `Fajr Attendance — ${formatDateKeyLong(data.dateKey)}`
      );
      if (outcome === "downloaded") {
        showToast("Daily attendance PNG downloaded.", "success");
      }
    } catch {
      showToast("Could not export PNG. Please try again.", "error");
    } finally {
      setExporting(false);
    }
  }

  const isAnySaving = savingStudentIds.size > 0 || bulkSaving;

  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-20 -mx-4 px-4 py-3 bg-canvas/95 backdrop-blur border-b border-line space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void loadDate(addDaysToDateKey(data.dateKey, -1))}
            disabled={loadingDate}
            aria-label="Previous day"
            className="inline-flex items-center justify-center h-11 w-11 rounded-[var(--radius-control)] border border-line bg-surface text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex-1 min-w-0 text-center">
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              <span className="text-sm sm:text-base font-bold text-ink truncate">
                {formatDateKeyLong(data.dateKey)}
              </span>
              {data.isToday ? (
                <Badge tone="brand">Today</Badge>
              ) : (
                <Badge tone="gold">Past / Other Date</Badge>
              )}
            </div>
            <div className="mt-1 flex items-center justify-center gap-2">
              <label className="relative inline-flex items-center gap-1.5 text-xs font-medium text-brand cursor-pointer">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pick date</span>
                <input
                  type="date"
                  aria-label="Select attendance date"
                  value={data.dateKey}
                  onChange={(e) => {
                    if (e.target.value) {
                      void loadDate(e.target.value);
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </label>
              {!data.isToday ? (
                <button
                  type="button"
                  onClick={() => void loadDate(data.todayDateKey)}
                  className="text-xs font-semibold text-ink-muted hover:text-brand underline cursor-pointer"
                >
                  Back to Today
                </button>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadDate(addDaysToDateKey(data.dateKey, 1))}
            disabled={loadingDate}
            aria-label="Next day"
            className="inline-flex items-center justify-center h-11 w-11 rounded-[var(--radius-control)] border border-line bg-surface text-ink hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 font-semibold text-present">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {liveCounts.present} Present
            </span>
            <span className="text-line">·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-absent">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              {liveCounts.absent} Absent
            </span>
            <span className="text-line">·</span>
            <span className="font-medium text-unmarked">
              {liveCounts.unmarked} Unmarked
            </span>
          </div>

          {isAnySaving ? (
            <span
              className="inline-flex items-center gap-1 text-brand font-medium shrink-0"
              aria-live="polite"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Saving…
            </span>
          ) : null}
        </div>
      </div>

      {loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => void loadDate(data.dateKey)}
        />
      ) : loadingDate ? (
        <div className="space-y-2.5 animate-pulse" aria-busy="true">
          <div className="h-12 rounded-[var(--radius-control)] bg-surface border border-line" />
          <div className="h-18 rounded-[var(--radius-card)] bg-surface border border-line" />
          <div className="h-18 rounded-[var(--radius-card)] bg-surface border border-line" />
          <div className="h-18 rounded-[var(--radius-card)] bg-surface border border-line" />
        </div>
      ) : data.rows.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title="No active students yet"
          description={
            canEdit
              ? "Add students first so you can mark daily Fajr attendance."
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
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs text-ink-muted">
              {canEdit
                ? "Tap Present or Absent to save immediately."
                : "View-only mode · Sign in as admin to edit."}
            </p>
            <div className="flex items-center gap-2 ml-auto">
              <Button
                size="sm"
                variant="secondary"
                disabled={exporting}
                onClick={() => void handleExportPng()}
              >
                <Share2 className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>{exporting ? "Exporting…" : "Share PNG"}</span>
              </Button>
              {canEdit && activeRows.length > 0 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={allActivePresent || bulkSaving}
                  onClick={() => setConfirmBulkOpen(true)}
                >
                  <CheckCheck
                    className="h-4 w-4 text-present"
                    aria-hidden="true"
                  />
                  <span>Mark All Present</span>
                </Button>
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            {data.rows.map((row) => {
              const isSaving = savingStudentIds.has(row.studentId);
              const isPresent = row.status === "present";
              const isAbsent = row.status === "absent";

              return (
                <Card
                  key={row.studentId}
                  padded={false}
                  className={`px-3.5 py-3 flex items-center justify-between gap-3 ${
                    !row.studentIsActive ? "bg-surface-subtle/60" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-semibold text-[15px] text-ink leading-snug break-words">
                        {row.studentName}
                      </p>
                      {!row.studentIsActive ? (
                        <Badge tone="unmarked">Inactive</Badge>
                      ) : null}
                    </div>
                    {row.studentAddress ? (
                      <p className="text-xs font-medium text-ink-muted truncate">
                        {row.studentAddress}
                      </p>
                    ) : null}
                    {canEdit ? (
                      <p className="text-[11px] text-ink-muted/85 truncate">
                        {isSaving
                          ? "Saving…"
                          : row.updatedByName
                            ? `Updated by ${row.updatedByName}`
                            : "Unmarked"}
                      </p>
                    ) : null}
                  </div>

                  {canEdit ? (
                    <div
                      role="group"
                      aria-label={`Attendance for ${row.studentName}`}
                      className="inline-flex items-center rounded-[var(--radius-control)] border border-line bg-surface-subtle p-0.5 shrink-0"
                    >
                      <button
                        type="button"
                        disabled={isSaving}
                        aria-pressed={isPresent}
                        onClick={() => void handleMarkStatus(row, "present")}
                        className={`inline-flex items-center justify-center gap-1 min-h-11 min-w-[78px] px-2.5 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                          isPresent
                            ? "bg-present text-white shadow-xs"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Present</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        aria-pressed={isAbsent}
                        onClick={() => void handleMarkStatus(row, "absent")}
                        className={`inline-flex items-center justify-center gap-1 min-h-11 min-w-[74px] px-2.5 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                          isAbsent
                            ? "bg-absent text-white shadow-xs"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Absent</span>
                      </button>
                    </div>
                  ) : (
                    <Badge
                      tone={
                        isPresent
                          ? "present"
                          : isAbsent
                            ? "absent"
                            : "unmarked"
                      }
                      className="py-1.5 px-3 text-xs shrink-0"
                    >
                      {isPresent ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : isAbsent ? (
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isPresent
                          ? "Present"
                          : isAbsent
                            ? "Absent"
                            : "Unmarked"}
                      </span>
                    </Badge>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {canEdit ? (
        <ConfirmDialog
          open={confirmBulkOpen}
          title="Mark all active students Present?"
          description={`This will set Present for all ${activeRows.length} active student(s) on ${formatDateKeyLong(data.dateKey)}. You can still tap any individual student to change them to Absent afterward.`}
          confirmLabel="Mark All Present"
          loading={bulkSaving}
          onConfirm={() => void handleBulkMarkPresent()}
          onCancel={() => setConfirmBulkOpen(false)}
        />
      ) : null}
    </div>
  );
}

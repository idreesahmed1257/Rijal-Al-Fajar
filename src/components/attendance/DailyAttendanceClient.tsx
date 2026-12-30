"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  Eraser,
} from "lucide-react";
import type {
  DailyAttendanceResponse,
  DailyAttendanceRow,
} from "@/services/attendance.service";
import {
  applyAbsentByDefault,
  calculateDailyCounts,
  getStreakOnDay,
} from "@/services/attendance-stats";
import {
  addDaysToDateKey,
  formatDateKeyLong,
  isValidDateKey,
} from "@/lib/dates/timezone";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import { normalizeName } from "@/lib/utils/normalize";
import {
  renderDailyAttendancePng,
  shareOrDownloadPng,
} from "@/lib/export/attendance-png";
import { AddStudentSheet } from "@/components/attendance/AddStudentSheet";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StreakBadge } from "@/components/ui/StreakBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface DailyAttendanceClientProps {
  initialData: DailyAttendanceResponse;
  canEdit: boolean;
}

const REFRESH_INTERVAL_MS = 10_000;

/** Same order as the server: active students first, then by name. */
function compareRows(a: DailyAttendanceRow, b: DailyAttendanceRow): number {
  if (a.studentIsActive !== b.studentIsActive) {
    return a.studentIsActive ? -1 : 1;
  }
  if (a.recentPresentDays !== b.recentPresentDays) {
    return b.recentPresentDays - a.recentPresentDays;
  }
  const nameA = normalizeName(a.studentName);
  const nameB = normalizeName(b.studentName);
  return nameA === nameB ? 0 : nameA < nameB ? -1 : 1;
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
  const localChangeRef = useRef(0);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const closeAdd = useCallback(() => setAddOpen(false), []);

  const activeRows = useMemo(
    () => data.rows.filter((row) => row.studentIsActive),
    [data.rows]
  );

  const liveCounts = useMemo(() => calculateDailyCounts(data.rows), [data.rows]);
  const isTaken = data.rows.some((row) => row.isRecorded);
  const canMark = canEdit && data.dateKey <= data.todayDateKey;

  const allActivePresent =
    activeRows.length > 0 && liveCounts.present === activeRows.length;

  // Several admins mark at once, and an installed app can stay open overnight.
  // Keep the open sheet current: pick up other admins' marks, and move to the
  // new day so marks are not saved against yesterday.
  const { isToday, dateKey: shownDateKey } = data;
  useEffect(() => {
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      if (inFlightRef.current.size > 0) return;
      const version = localChangeRef.current;
      try {
        const latest = await apiRequest<DailyAttendanceResponse>(
          isToday ? "/api/attendance" : `/api/attendance?date=${shownDateKey}`
        );
        // Something changed here meanwhile, so this response may be outdated.
        if (version !== localChangeRef.current) return;
        setData((prev) => (prev.dateKey === shownDateKey ? latest : prev));
        if (latest.dateKey !== shownDateKey) {
          setAddOpen(false);
          setConfirmBulkOpen(false);
          setConfirmClearOpen(false);
        }
      } catch {
        // Offline: keep the current sheet, saving reports its own errors.
      }
    }
    document.addEventListener("visibilitychange", refresh);
    const timer = canEdit
      ? window.setInterval(refresh, REFRESH_INTERVAL_MS)
      : undefined;
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    };
  }, [canEdit, isToday, shownDateKey]);

  function handleStudentMarkedPresent(row: DailyAttendanceRow, dateKey: string) {
    localChangeRef.current += 1;
    setData((prev) => {
      if (prev.dateKey !== dateKey) return prev;
      const existing = prev.rows.find((r) => r.studentId === row.studentId);
      return {
        ...prev,
        rows: applyAbsentByDefault(
          [
            ...prev.rows.filter((r) => r.studentId !== row.studentId),
            {
              ...row,
              recentPresentDays: existing?.recentPresentDays ?? 0,
              streakBefore: existing?.streakBefore ?? 0,
            },
          ].sort(compareRows)
        ),
      };
    });
    setAddOpen(false);
    showToast(`${row.studentName} marked Present.`, "success");
  }

  async function loadDate(targetDateKey: string) {
    if (!isValidDateKey(targetDateKey)) return;
    localChangeRef.current += 1;
    setLoadingDate(true);
    setLoadError(null);
    try {
      const next = await apiRequest<DailyAttendanceResponse>(
        `/api/attendance?date=${encodeURIComponent(targetDateKey)}`
      );
      localChangeRef.current += 1;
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
    if (!canMark) return;
    if (row.status === nextStatus) {
      return;
    }
    if (inFlightRef.current.has(row.studentId)) {
      return;
    }

    inFlightRef.current.add(row.studentId);
    localChangeRef.current += 1;
    setSavingStudentIds((prev) => new Set(prev).add(row.studentId));

    const previousRow = { ...row };
    const markedDateKey = data.dateKey;
    // The admin may switch dates while a save is in flight; never write this
    // date's result onto another date's sheet.
    const updateRow = (
      update: (current: DailyAttendanceRow) => DailyAttendanceRow
    ) =>
      setData((prev) =>
        prev.dateKey === markedDateKey
          ? {
              ...prev,
              rows: applyAbsentByDefault(
                prev.rows.map((r) =>
                  r.studentId === row.studentId ? update(r) : r
                )
              ),
            }
          : prev
      );
    updateRow((r) => ({ ...r, status: nextStatus, isRecorded: true }));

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
          dateKey: markedDateKey,
          status: nextStatus,
        }),
      });

      updateRow((r) => ({
        ...r,
        status: result.record.status,
        updatedByName: result.record.updatedByName,
        updatedAt: result.record.updatedAt,
      }));
    } catch (err) {
      updateRow(() => previousRow);
      showToast(
        err instanceof ClientApiError
          ? err.message
          : `Could not save attendance for ${row.studentName}.`,
        "error"
      );
    } finally {
      inFlightRef.current.delete(row.studentId);
      localChangeRef.current += 1;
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

  async function handleClearDay() {
    setClearing(true);
    try {
      await apiRequest("/api/attendance", {
        method: "DELETE",
        body: JSON.stringify({ dateKey: data.dateKey }),
      });
      setConfirmClearOpen(false);
      await loadDate(data.dateKey);
      showToast("Attendance cleared for this day.", "success");
    } catch (err) {
      showToast(
        err instanceof ClientApiError
          ? err.message
          : "Could not clear this day.",
        "error"
      );
    } finally {
      setClearing(false);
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
                  max={data.todayDateKey}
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
            disabled={loadingDate || data.dateKey >= data.todayDateKey}
            aria-label="Next day"
            className="inline-flex items-center justify-center h-11 w-11 rounded-[var(--radius-control)] border border-line bg-surface text-ink hover:bg-surface-subtle cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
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
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAnySaving ? (
              <span
                className="inline-flex items-center text-brand"
                role="status"
              >
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
                <span className="sr-only">Saving…</span>
              </span>
            ) : null}
            {canEdit ? (
              <Button
                size="sm"
                disabled={loadingDate || Boolean(loadError) || !canMark}
                onClick={() => setAddOpen(true)}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Add Student</span>
              </Button>
            ) : null}
          </div>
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
              <Button onClick={() => setAddOpen(true)}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Add First Student</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs text-ink-muted">
              {!canEdit
                ? isTaken
                  ? "View-only mode · Sign in as admin to edit."
                  : "Attendance has not been taken for this day."
                : !canMark
                  ? "This day has not come yet, so it cannot be marked."
                  : isTaken
                    ? "Everyone not marked Present is Absent. Tap to change."
                    : "Not taken yet. Once you mark one student, the rest count as Absent."}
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
              {canMark && activeRows.length > 0 ? (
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
                    <StreakBadge days={getStreakOnDay(row)} />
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
                            : row.status === "absent"
                              ? "Absent by default"
                              : row.hasJoined
                                ? "Not taken yet"
                                : "Joined after this day"}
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
                        disabled={isSaving || !canMark}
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
                        disabled={isSaving || !canMark}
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
                            : row.hasJoined
                              ? "Not taken"
                              : "Not joined"}
                      </span>
                    </Badge>
                  )}
                </Card>
              );
            })}
          </div>

          {canMark && isTaken ? (
            <div className="flex justify-center">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmClearOpen(true)}
              >
                <Eraser className="h-4 w-4 text-absent" aria-hidden="true" />
                <span>Clear Day</span>
              </Button>
            </div>
          ) : null}
        </>
      )}

      {canEdit && addOpen ? (
        <AddStudentSheet
          dateKey={data.dateKey}
          isToday={data.isToday}
          onClose={closeAdd}
          onMarkedPresent={handleStudentMarkedPresent}
        />
      ) : null}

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

      {canEdit ? (
        <ConfirmDialog
          open={confirmClearOpen}
          title="Clear this day?"
          description={`This removes every Present and Absent mark for ${formatDateKeyLong(data.dateKey)}, including marks by other admins. The day will no longer count for anyone. This cannot be undone.`}
          confirmLabel="Clear Day"
          confirmVariant="danger"
          loading={clearing}
          onConfirm={() => void handleClearDay()}
          onCancel={() => setConfirmClearOpen(false)}
        />
      ) : null}
    </div>
  );
}

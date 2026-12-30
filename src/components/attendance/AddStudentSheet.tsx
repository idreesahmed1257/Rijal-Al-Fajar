"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import type { DailyAttendanceRow } from "@/services/attendance.service";
import type { StudentSummary } from "@/services/student.service";
import { formatDateKeyLong } from "@/lib/dates/timezone";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

interface AttendanceRecordResult {
  status: "present" | "absent";
  updatedByName: string;
  updatedAt: string;
}

interface ExistingStudent {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
}

interface AddStudentSheetProps {
  dateKey: string;
  isToday: boolean;
  onClose: () => void;
  onMarkedPresent: (row: DailyAttendanceRow, dateKey: string) => void;
}

function toPresentRow(
  student: { id: string; name: string; address: string },
  record: AttendanceRecordResult
): DailyAttendanceRow {
  return {
    studentId: student.id,
    studentName: student.name,
    studentAddress: student.address,
    studentIsActive: true,
    status: record.status,
    isRecorded: true,
    recentPresentDays: 0,
    streakBefore: 0,
    hasJoined: true,
    updatedByName: record.updatedByName,
    updatedAt: record.updatedAt,
  };
}

/** Mount only while open so every new child starts with an empty form. */
export function AddStudentSheet({
  dateKey,
  isToday,
  onClose,
  onMarkedPresent,
}: AddStudentSheetProps) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ExistingStudent[]>([]);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingRef.current) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function save(action: () => Promise<DailyAttendanceRow>) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      onMarkedPresent(await action(), dateKey);
    } catch (err) {
      const matches =
        err instanceof ClientApiError && err.code === "DUPLICATE_STUDENT_NAME"
          ? (err.details?.existingStudents as ExistingStudent[] | undefined)
          : undefined;
      if (matches?.length) {
        setExisting(matches);
      } else {
        setError(
          err instanceof ClientApiError
            ? err.message
            : "Could not add student. Please try again."
        );
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function addNew(allowDuplicate: boolean) {
    if (!name.trim()) {
      setError("Student name is required.");
      return;
    }
    void save(async () => {
      const { student, record } = await apiRequest<{
        student: StudentSummary;
        record: AttendanceRecordResult;
      }>("/api/students", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim(),
          allowDuplicate,
          markPresentOn: dateKey,
        }),
      });
      return toPresentRow(student, record);
    });
  }

  function markExisting(student: ExistingStudent) {
    void save(async () => {
      if (!student.isActive) {
        await apiRequest(`/api/students/${student.id}/activate`, {
          method: "PATCH",
        });
      }
      const { record } = await apiRequest<{ record: AttendanceRecordResult }>(
        "/api/attendance",
        {
          method: "PUT",
          body: JSON.stringify({
            studentId: student.id,
            dateKey,
            status: "present",
          }),
        }
      );
      return toPresentRow(student, record);
    });
  }

  return (
    // Anchored to the top so the phone keyboard never covers the fields.
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/45 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-student-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-surface border border-line p-4 shadow-xl space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="add-student-title"
              className="text-lg font-semibold text-ink"
            >
              Add Student
            </h2>
            <p className="text-xs text-ink-muted">
              Will be marked Present for{" "}
              {isToday ? "today" : formatDateKeyLong(dateKey)}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="inline-flex items-center justify-center h-11 w-11 -mt-1.5 -mr-1.5 rounded-lg text-ink-muted hover:bg-surface-subtle cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-absent-soft border border-absent/20 px-3 py-2 text-sm text-absent"
          >
            {error}
          </p>
        ) : null}

        {existing.length > 0 ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-ink">
              This name is already on your list. Is it the same child?
            </p>
            <ul className="space-y-2">
              {existing.map((student) => (
                <li
                  key={student.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink break-words">
                      {student.name}
                    </p>
                    <p className="text-xs text-ink-muted truncate">
                      {student.address || "No address added"}
                    </p>
                    {!student.isActive ? (
                      <Badge tone="unmarked">Inactive</Badge>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    disabled={saving}
                    onClick={() => markExisting(student)}
                    aria-label={`Same child, mark ${student.name} Present`}
                    className="shrink-0"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Present</span>
                  </Button>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() => setExisting([])}
              >
                Edit Name
              </Button>
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() => addNew(true)}
              >
                Different Child
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addNew(false);
            }}
            className="space-y-3"
            noValidate
          >
            <Input
              id="new-student-name"
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                // The keyboard's "next" key moves on instead of saving early.
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  document.getElementById("new-student-address")?.focus();
                }
              }}
              placeholder="Student's full name"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
              maxLength={100}
              autoFocus
              required
            />
            <Input
              id="new-student-address"
              label="Address (optional)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House number, street, or neighborhood"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={400}
            />
            <Button type="submit" fullWidth disabled={saving}>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? "Saving…" : "Add & Mark Present"}</span>
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  UserPlus,
  Users,
  MapPin,
  Pencil,
  UserX,
  UserCheck,
  MoreVertical,
} from "lucide-react";
import type { StudentSummary } from "@/services/student.service";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

interface StudentListClientProps {
  initialStudents: StudentSummary[];
}

export function StudentListClient({ initialStudents }: StudentListClientProps) {
  const { showToast } = useToast();
  const [students, setStudents] = useState<StudentSummary[]>(initialStudents);
  const [showInactive, setShowInactive] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<StudentSummary | null>(
    null
  );
  const [mutating, setMutating] = useState(false);

  const activeCount = useMemo(
    () => students.filter((s) => s.isActive).length,
    [students]
  );
  const inactiveCount = students.length - activeCount;

  const visibleStudents = useMemo(
    () =>
      showInactive ? students : students.filter((student) => student.isActive),
    [students, showInactive]
  );

  async function handleConfirmStatusChange() {
    if (!confirmTarget) return;
    setMutating(true);
    const endpoint = confirmTarget.isActive
      ? `/api/students/${confirmTarget.id}/deactivate`
      : `/api/students/${confirmTarget.id}/activate`;
    try {
      const data = await apiRequest<{ student: StudentSummary }>(endpoint, {
        method: "PATCH",
      });
      setStudents((prev) =>
        prev.map((s) => (s.id === data.student.id ? data.student : s))
      );
      showToast(
        data.student.isActive
          ? `${data.student.name} reactivated.`
          : `${data.student.name} deactivated.`,
        "success"
      );
      setConfirmTarget(null);
    } catch (err) {
      showToast(
        err instanceof ClientApiError
          ? err.message
          : "Could not update student status.",
        "error"
      );
    } finally {
      setMutating(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink">Students</h1>
          <p className="text-sm text-ink-muted">
            {activeCount} active{inactiveCount > 0 ? ` · ${inactiveCount} inactive` : ""}
          </p>
        </div>
        <Link
          href="/students/new"
          className="inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-[var(--radius-control)] bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors shrink-0"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add Student</span>
        </Link>
      </div>

      {inactiveCount > 0 ? (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowInactive((prev) => !prev)}
            className="text-xs font-medium text-brand hover:underline min-h-9 px-2 cursor-pointer"
          >
            {showInactive
              ? "Hide deactivated students"
              : `Show deactivated (${inactiveCount})`}
          </button>
        </div>
      ) : null}

      {visibleStudents.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title="No active students yet"
          description="Add the children in your Fajr attendance group to begin recording daily attendance."
          action={
            <Link
              href="/students/new"
              className="inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-[var(--radius-control)] bg-brand text-white text-sm font-semibold hover:bg-brand-hover transition-colors"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add First Student</span>
            </Link>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {visibleStudents.map((student) => {
            const menuOpen = openMenuId === student.id;
            return (
              <Card
                key={student.id}
                className={`relative flex items-start justify-between gap-3 ${
                  !student.isActive ? "opacity-75 bg-surface-subtle/50" : ""
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-semibold text-ink break-words">
                      {student.name}
                    </h2>
                    {!student.isActive ? (
                      <Badge tone="unmarked">Inactive</Badge>
                    ) : null}
                  </div>
                  {student.address ? (
                    <p className="text-sm text-ink-muted flex items-start gap-1.5 break-words">
                      <MapPin
                        className="h-4 w-4 shrink-0 mt-0.5 text-ink-muted/80"
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2">{student.address}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-ink-muted/70">No address added</p>
                  )}
                </div>

                <div className="relative shrink-0">
                  <button
                    type="button"
                    aria-label={`Actions for ${student.name}`}
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    onClick={() =>
                      setOpenMenuId((prev) =>
                        prev === student.id ? null : student.id
                      )
                    }
                    className="inline-flex items-center justify-center h-11 w-11 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors cursor-pointer"
                  >
                    <MoreVertical className="h-5 w-5" aria-hidden="true" />
                  </button>

                  {menuOpen ? (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1 w-44 rounded-xl bg-surface border border-line shadow-lg py-1 z-20"
                    >
                      <Link
                        href={`/students/${student.id}/edit`}
                        role="menuitem"
                        onClick={() => setOpenMenuId(null)}
                        className="flex items-center gap-2.5 px-3.5 min-h-11 text-sm text-ink hover:bg-surface-subtle"
                      >
                        <Pencil className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>Edit details</span>
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          setConfirmTarget(student);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3.5 min-h-11 text-sm cursor-pointer ${
                          student.isActive
                            ? "text-absent hover:bg-absent-soft/60"
                            : "text-present hover:bg-present-soft/60"
                        }`}
                      >
                        {student.isActive ? (
                          <>
                            <UserX className="h-4 w-4" aria-hidden="true" />
                            <span>Deactivate</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-4 w-4" aria-hidden="true" />
                            <span>Reactivate</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.isActive
            ? `Deactivate ${confirmTarget.name}?`
            : `Reactivate ${confirmTarget?.name ?? ""}?`
        }
        description={
          confirmTarget?.isActive
            ? "This student will be removed from today's active attendance list. Their past attendance records will remain intact."
            : "This student will reappear in the daily attendance list."
        }
        confirmLabel={confirmTarget?.isActive ? "Deactivate" : "Reactivate"}
        confirmVariant={confirmTarget?.isActive ? "danger" : "primary"}
        loading={mutating}
        onConfirm={handleConfirmStatusChange}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import type { StudentSummary } from "@/services/student.service";
import { apiRequest, ClientApiError } from "@/lib/http/client";
import { Card } from "@/components/ui/Card";
import { Input, Textarea } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface StudentFormProps {
  mode: "create" | "edit";
  initialStudent?: StudentSummary;
}

export function StudentForm({ mode, initialStudent }: StudentFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState(initialStudent?.name ?? "");
  const [address, setAddress] = useState(initialStudent?.address ?? "");
  const [error, setError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitStudent(allowDuplicate: boolean) {
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Student name is required.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        await apiRequest<{ student: StudentSummary }>("/api/students", {
          method: "POST",
          body: JSON.stringify({
            name: trimmedName,
            address: address.trim(),
            allowDuplicate,
          }),
        });
        showToast(`${trimmedName} added.`, "success");
      } else if (initialStudent) {
        await apiRequest<{ student: StudentSummary }>(
          `/api/students/${initialStudent.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              name: trimmedName,
              address: address.trim(),
            }),
          }
        );
        showToast(`${trimmedName} updated.`, "success");
      }
      router.push("/students");
      router.refresh();
    } catch (err) {
      if (err instanceof ClientApiError) {
        if (err.code === "DUPLICATE_STUDENT_NAME") {
          setDuplicateWarning(err.message);
        } else {
          setError(err.message);
        }
      } else {
        setError("Could not save student. Please try again.");
      }
      setSubmitting(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDuplicateWarning(null);
    void submitStudent(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href="/students"
          aria-label="Back to students"
          className="inline-flex items-center justify-center h-11 w-11 rounded-lg text-ink hover:bg-surface-subtle transition-colors"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-ink">
            {mode === "create" ? "Add Student" : "Edit Student"}
          </h1>
          <p className="text-sm text-ink-muted">
            {mode === "create"
              ? "Add a child to the Fajr attendance list."
              : "Update the student's name or address."}
          </p>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-absent-soft border border-absent/20 px-3 py-2.5 text-sm text-absent"
          >
            {error}
          </p>
        ) : null}

        {duplicateWarning ? (
          <div
            role="alert"
            className="rounded-xl bg-gold/15 border border-gold/40 p-3.5 space-y-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-ink">
              <AlertTriangle
                className="h-4 w-4 text-brand shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{duplicateWarning}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={submitting}
                onClick={() => void submitStudent(true)}
              >
                {submitting ? "Adding..." : "Yes, Add Anyway"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={submitting}
                onClick={() => setDuplicateWarning(null)}
              >
                Edit Name
              </Button>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
          <Input
            label="Name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (duplicateWarning) setDuplicateWarning(null);
            }}
            placeholder="Student's full name"
            autoComplete="off"
            required
          />

          <Textarea
            label="Address (optional)"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House number, street, or neighborhood"
            rows={3}
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
            <Link
              href="/students"
              className="inline-flex items-center justify-center min-h-12 px-4 rounded-[var(--radius-control)] border border-line bg-surface text-sm font-semibold text-ink hover:bg-surface-subtle transition-colors"
            >
              Cancel
            </Link>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Add Student"
                  : "Save Changes"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

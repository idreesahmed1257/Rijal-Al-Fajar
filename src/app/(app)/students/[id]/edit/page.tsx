import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/session";
import { objectIdSchema } from "@/lib/validations/schemas";
import { getStudentById } from "@/services/student.service";
import { StudentForm } from "@/components/students/StudentForm";
import { Card } from "@/components/ui/Card";

export const dynamic = "force-dynamic";

interface EditStudentPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditStudentPage({ params }: EditStudentPageProps) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/login");
  }

  const { id } = await params;
  const parsed = objectIdSchema.safeParse(id);

  if (!parsed.success) {
    return (
      <Card className="py-10 px-5 text-center space-y-3">
        <h1 className="text-base font-semibold text-ink">Student not found</h1>
        <p className="text-sm text-ink-muted">
          The requested student record could not be found.
        </p>
        <Link
          href="/students"
          className="inline-flex items-center justify-center min-h-11 px-4 rounded-[var(--radius-control)] bg-brand text-white text-sm font-semibold"
        >
          Back to Students
        </Link>
      </Card>
    );
  }

  let student = null;
  try {
    student = await getStudentById(parsed.data);
  } catch {
    student = null;
  }

  if (!student) {
    return (
      <Card className="py-10 px-5 text-center space-y-3">
        <h1 className="text-base font-semibold text-ink">Student not found</h1>
        <p className="text-sm text-ink-muted">
          This student may no longer exist.
        </p>
        <Link
          href="/students"
          className="inline-flex items-center justify-center min-h-11 px-4 rounded-[var(--radius-control)] bg-brand text-white text-sm font-semibold"
        >
          Back to Students
        </Link>
      </Card>
    );
  }

  return <StudentForm mode="edit" initialStudent={student} />;
}

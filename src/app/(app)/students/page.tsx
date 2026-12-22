import React from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/session";
import { listStudents } from "@/services/student.service";
import { StudentListClient } from "@/components/students/StudentListClient";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/login");
  }

  const students = await listStudents({ includeInactive: true });
  return <StudentListClient initialStudents={students} />;
}

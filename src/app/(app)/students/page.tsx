import React from "react";
import { listStudents } from "@/services/student.service";
import { StudentListClient } from "@/components/students/StudentListClient";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const students = await listStudents({ includeInactive: true });
  return <StudentListClient initialStudents={students} />;
}

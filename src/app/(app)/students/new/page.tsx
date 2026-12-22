import React from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/session";
import { StudentForm } from "@/components/students/StudentForm";

export const dynamic = "force-dynamic";

export default async function NewStudentPage() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/login");
  }

  return <StudentForm mode="create" />;
}

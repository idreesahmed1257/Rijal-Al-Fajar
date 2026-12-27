import React from "react";
import { getCurrentAdmin } from "@/lib/auth/session";
import { isValidMonthKey } from "@/lib/dates/timezone";
import { getMonthlyAttendance } from "@/services/attendance.service";
import { MonthlyAttendanceClient } from "@/components/monthly/MonthlyAttendanceClient";

export const dynamic = "force-dynamic";

interface MonthlyPageProps {
  searchParams: Promise<{ month?: string }>;
}

export default async function MonthlyPage({ searchParams }: MonthlyPageProps) {
  const [admin, { month }] = await Promise.all([
    getCurrentAdmin(),
    searchParams,
  ]);
  const initialData = await getMonthlyAttendance(
    month && isValidMonthKey(month) ? month : undefined,
    { includeAddresses: Boolean(admin) }
  );
  return (
    <MonthlyAttendanceClient
      initialData={initialData}
      showAddress={Boolean(admin)}
    />
  );
}

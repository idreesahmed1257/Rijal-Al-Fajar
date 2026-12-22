import React from "react";
import { isValidDateKey } from "@/lib/dates/timezone";
import { getDailyAttendance } from "@/services/attendance.service";
import { DailyAttendanceClient } from "@/components/attendance/DailyAttendanceClient";

export const dynamic = "force-dynamic";

interface AttendancePageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function AttendancePage({
  searchParams,
}: AttendancePageProps) {
  const params = await searchParams;
  const validDate =
    params.date && isValidDateKey(params.date) ? params.date : undefined;
  const initialData = await getDailyAttendance(validDate);

  return <DailyAttendanceClient initialData={initialData} />;
}

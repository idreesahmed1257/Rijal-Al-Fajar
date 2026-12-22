import React from "react";
import { isValidDateKey } from "@/lib/dates/timezone";
import { getWeeklyAttendance } from "@/services/attendance.service";
import { WeeklyAttendanceClient } from "@/components/weekly/WeeklyAttendanceClient";

export const dynamic = "force-dynamic";

interface WeeklyPageProps {
  searchParams: Promise<{ weekStart?: string }>;
}

export default async function WeeklyPage({ searchParams }: WeeklyPageProps) {
  const params = await searchParams;
  const validWeekStart =
    params.weekStart && isValidDateKey(params.weekStart)
      ? params.weekStart
      : undefined;
  const initialData = await getWeeklyAttendance(validWeekStart);

  return <WeeklyAttendanceClient initialData={initialData} />;
}

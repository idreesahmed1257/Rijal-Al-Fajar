import { compareDateKeys } from "@/lib/dates/timezone";

export type AttendanceStatus = "present" | "absent" | "unmarked";

export interface DailyCounts {
  total: number;
  present: number;
  absent: number;
  unmarked: number;
}

export interface WeeklyStudentInput {
  id: string;
  name: string;
  address?: string;
  isActive: boolean;
  createdDateKey: string;
  deactivatedDateKey: string | null;
}

export interface WeeklyRecordInput {
  studentId: string;
  dateKey: string;
  status: "present" | "absent";
}

export interface WeeklyDayCell {
  dateKey: string;
  status: AttendanceStatus;
  isFuture: boolean;
  isExpected: boolean;
}

export interface WeeklyStudentSummary {
  studentId: string;
  name: string;
  address: string;
  isActive: boolean;
  presentDays: number;
  absentDays: number;
  unmarkedDays: number;
  attendancePercentage: number | null;
  days: WeeklyDayCell[];
}

export interface WeeklyDayGroupCount {
  dateKey: string;
  present: number;
  absent: number;
  unmarked: number;
  isFuture: boolean;
}

export interface WeeklyStatsResult {
  students: WeeklyStudentSummary[];
  dayCounts: WeeklyDayGroupCount[];
  totalPresent: number;
  totalAbsent: number;
  totalUnmarked: number;
  groupPercentage: number | null;
}

export function calculateAttendancePercentage(
  present: number,
  absent: number
): number | null {
  const denominator = present + absent;
  if (denominator <= 0) {
    return null;
  }
  return Math.round((present / denominator) * 100);
}

export function calculateDailyCounts(
  activeStudentIds: string[],
  recordsByStudentId: Map<string, "present" | "absent">
): DailyCounts {
  const total = activeStudentIds.length;
  let present = 0;
  let absent = 0;

  for (const studentId of activeStudentIds) {
    const status = recordsByStudentId.get(studentId);
    if (status === "present") {
      present += 1;
    } else if (status === "absent") {
      absent += 1;
    }
  }

  const unmarked = Math.max(0, total - present - absent);
  return { total, present, absent, unmarked };
}

export function isStudentExpectedOnDate(
  student: WeeklyStudentInput,
  dateKey: string,
  todayDateKey: string
): boolean {
  if (compareDateKeys(dateKey, todayDateKey) > 0) {
    return false;
  }
  if (compareDateKeys(dateKey, student.createdDateKey) < 0) {
    return false;
  }
  if (
    !student.isActive &&
    student.deactivatedDateKey &&
    compareDateKeys(dateKey, student.deactivatedDateKey) > 0
  ) {
    return false;
  }
  return true;
}

export function calculateWeeklyStats(params: {
  students: WeeklyStudentInput[];
  records: WeeklyRecordInput[];
  weekDateKeys: string[];
  todayDateKey: string;
}): WeeklyStatsResult {
  const { students, records, weekDateKeys, todayDateKey } = params;

  const recordMap = new Map<string, "present" | "absent">();
  for (const rec of records) {
    recordMap.set(`${rec.studentId}:${rec.dateKey}`, rec.status);
  }

  const dayTotalsMap = new Map<
    string,
    { present: number; absent: number; unmarked: number; isFuture: boolean }
  >();
  for (const dateKey of weekDateKeys) {
    dayTotalsMap.set(dateKey, {
      present: 0,
      absent: 0,
      unmarked: 0,
      isFuture: compareDateKeys(dateKey, todayDateKey) > 0,
    });
  }

  let totalPresent = 0;
  let totalAbsent = 0;
  let totalUnmarked = 0;

  const studentSummaries: WeeklyStudentSummary[] = students.map((student) => {
    let presentDays = 0;
    let absentDays = 0;
    let unmarkedDays = 0;

    const days: WeeklyDayCell[] = weekDateKeys.map((dateKey) => {
      const isFuture = compareDateKeys(dateKey, todayDateKey) > 0;
      const recorded = recordMap.get(`${student.id}:${dateKey}`);
      const expected = isStudentExpectedOnDate(student, dateKey, todayDateKey);
      const dayBucket = dayTotalsMap.get(dateKey)!;

      if (recorded === "present") {
        presentDays += 1;
        totalPresent += 1;
        dayBucket.present += 1;
        return {
          dateKey,
          status: "present",
          isFuture,
          isExpected: true,
        };
      }

      if (recorded === "absent") {
        absentDays += 1;
        totalAbsent += 1;
        dayBucket.absent += 1;
        return {
          dateKey,
          status: "absent",
          isFuture,
          isExpected: true,
        };
      }

      if (expected) {
        unmarkedDays += 1;
        totalUnmarked += 1;
        dayBucket.unmarked += 1;
      }

      return {
        dateKey,
        status: "unmarked",
        isFuture,
        isExpected: expected,
      };
    });

    return {
      studentId: student.id,
      name: student.name,
      address: student.address ?? "",
      isActive: student.isActive,
      presentDays,
      absentDays,
      unmarkedDays,
      attendancePercentage: calculateAttendancePercentage(
        presentDays,
        absentDays
      ),
      days,
    };
  });

  const dayCounts: WeeklyDayGroupCount[] = weekDateKeys.map((dateKey) => {
    const bucket = dayTotalsMap.get(dateKey)!;
    return {
      dateKey,
      present: bucket.present,
      absent: bucket.absent,
      unmarked: bucket.unmarked,
      isFuture: bucket.isFuture,
    };
  });

  return {
    students: studentSummaries,
    dayCounts,
    totalPresent,
    totalAbsent,
    totalUnmarked,
    groupPercentage: calculateAttendancePercentage(totalPresent, totalAbsent),
  };
}

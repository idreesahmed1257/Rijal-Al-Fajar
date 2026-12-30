import { compareDateKeys } from "@/lib/dates/timezone";

/**
 * A student is either present or absent on any day attendance was taken.
 * "unmarked" only means there is nothing to count: nobody was marked that day,
 * the day is in the future, or the student had not joined yet.
 */
export type AttendanceStatus = "present" | "absent" | "unmarked";

export interface DailyCounts {
  total: number;
  present: number;
  absent: number;
}

export interface WeeklyStudentInput {
  id: string;
  name: string;
  address?: string;
  isActive: boolean;
  joinedDateKey: string;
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
  attendancePercentage: number | null;
  /** Days present in a row, up to the end of the period or today. */
  streak: number;
  days: WeeklyDayCell[];
}

export interface WeeklyDayGroupCount {
  dateKey: string;
  present: number;
  absent: number;
  isFuture: boolean;
}

export interface WeeklyStatsResult {
  students: WeeklyStudentSummary[];
  dayCounts: WeeklyDayGroupCount[];
  totalPresent: number;
  totalAbsent: number;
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

export interface DayRow {
  studentIsActive: boolean;
  status: AttendanceStatus;
  /** An admin set this status; otherwise it follows from the rest of the day. */
  isRecorded: boolean;
  hasJoined: boolean;
}

/** Once anyone is marked on a day, everyone else is absent until tapped. */
export function applyAbsentByDefault<T extends DayRow>(rows: T[]): T[] {
  const isTaken = rows.some((row) => row.isRecorded);
  return rows.map((row) =>
    row.isRecorded
      ? row
      : {
          ...row,
          status:
            isTaken && row.hasJoined && row.studentIsActive
              ? "absent"
              : "unmarked",
        }
  );
}

/**
 * Days present in a row for each student, counting back from the newest day.
 * Pass only days that were taken, so a day nobody marked breaks no streak.
 */
export function calculateStreaks(
  presentIdsNewestFirst: string[][]
): Map<string, number> {
  const streaks = new Map<string, number>();
  for (const [index, presentIds] of presentIdsNewestFirst.entries()) {
    const unbroken = presentIds.filter(
      (id) => (streaks.get(id) ?? 0) === index
    );
    if (unbroken.length === 0) break;
    for (const id of unbroken) streaks.set(id, index + 1);
  }
  return streaks;
}

/** Shorter runs get no badge. */
export const MIN_STREAK_DAYS = 3;

/** The streak on the open day: it grows when present and ends when absent. */
export function getStreakOnDay(row: {
  status: AttendanceStatus;
  streakBefore: number;
}): number {
  if (row.status === "absent") return 0;
  return row.streakBefore + (row.status === "present" ? 1 : 0);
}

export function calculateDailyCounts(
  rows: Pick<DayRow, "studentIsActive" | "status">[]
): DailyCounts {
  const active = rows.filter((row) => row.studentIsActive);
  return {
    total: active.length,
    present: active.filter((row) => row.status === "present").length,
    absent: active.filter((row) => row.status === "absent").length,
  };
}

export function isStudentExpectedOnDate(
  student: WeeklyStudentInput,
  dateKey: string,
  todayDateKey: string
): boolean {
  if (compareDateKeys(dateKey, todayDateKey) > 0) {
    return false;
  }
  if (compareDateKeys(dateKey, student.joinedDateKey) < 0) {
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
  streaks?: Map<string, number>;
}): WeeklyStatsResult {
  const { students, records, weekDateKeys, todayDateKey, streaks } = params;

  const recordMap = new Map<string, "present" | "absent">();
  const takenDateKeys = new Set<string>();
  for (const rec of records) {
    takenDateKeys.add(rec.dateKey);
    recordMap.set(`${rec.studentId}:${rec.dateKey}`, rec.status);
  }

  const dayTotalsMap = new Map<
    string,
    { present: number; absent: number; isFuture: boolean }
  >();
  for (const dateKey of weekDateKeys) {
    dayTotalsMap.set(dateKey, {
      present: 0,
      absent: 0,
      isFuture: compareDateKeys(dateKey, todayDateKey) > 0,
    });
  }

  let totalPresent = 0;
  let totalAbsent = 0;

  const studentSummaries: WeeklyStudentSummary[] = students.map((student) => {
    let presentDays = 0;
    let absentDays = 0;

    const days: WeeklyDayCell[] = weekDateKeys.map((dateKey) => {
      const isFuture = compareDateKeys(dateKey, todayDateKey) > 0;
      const expected = isStudentExpectedOnDate(student, dateKey, todayDateKey);
      const status =
        recordMap.get(`${student.id}:${dateKey}`) ??
        (expected && takenDateKeys.has(dateKey) ? "absent" : "unmarked");
      const dayBucket = dayTotalsMap.get(dateKey)!;

      if (status === "present") {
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

      if (status === "absent") {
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
      attendancePercentage: calculateAttendancePercentage(
        presentDays,
        absentDays
      ),
      streak: streaks?.get(student.id) ?? 0,
      days,
    };
  });

  // Regulars first. Equal students keep the alphabetical order they came in.
  studentSummaries.sort(
    (a, b) => b.presentDays - a.presentDays || a.absentDays - b.absentDays
  );

  const dayCounts: WeeklyDayGroupCount[] = weekDateKeys.map((dateKey) => {
    const bucket = dayTotalsMap.get(dateKey)!;
    return {
      dateKey,
      present: bucket.present,
      absent: bucket.absent,
      isFuture: bucket.isFuture,
    };
  });

  return {
    students: studentSummaries,
    dayCounts,
    totalPresent,
    totalAbsent,
    groupPercentage: calculateAttendancePercentage(totalPresent, totalAbsent),
  };
}

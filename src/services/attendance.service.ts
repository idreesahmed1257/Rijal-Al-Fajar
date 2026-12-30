import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { Student } from "@/models/Student";
import { Attendance } from "@/models/Attendance";
import { Admin } from "@/models/Admin";
import {
  addDaysToDateKey,
  getDateKey,
  getTodayDateKey,
  getWeekDateKeys,
  getWeekEndDateKey,
  getWeekStartDateKey,
  formatWeekRange,
  addMonthsToMonthKey,
  formatMonth,
  getMonthDateKeys,
  getMonthKey,
} from "@/lib/dates/timezone";
import { ApiError } from "@/lib/http/responses";
import {
  applyAbsentByDefault,
  calculateAttendancePercentage,
  calculateDailyCounts,
  calculateStreaks,
  calculateWeeklyStats,
  type DailyCounts,
  type DayRow,
  type WeeklyStatsResult,
  type WeeklyStudentInput,
} from "@/services/attendance-stats";

export interface DailyAttendanceRow extends DayRow {
  studentId: string;
  studentName: string;
  studentAddress: string;
  /** Days present in the 30 days before this date; regulars are listed first. */
  recentPresentDays: number;
  /** Days present in a row before this date, not counting the date itself. */
  streakBefore: number;
  updatedByName: string | null;
  updatedAt: string | null;
}

export interface DailyAttendanceResponse {
  dateKey: string;
  todayDateKey: string;
  isToday: boolean;
  counts: DailyCounts;
  rows: DailyAttendanceRow[];
}

export interface WeeklyAttendanceResponse {
  weekStart: string;
  weekEnd: string;
  weekRangeLabel: string;
  previousWeekStart: string;
  nextWeekStart: string;
  todayDateKey: string;
  isCurrentWeek: boolean;
  weekDateKeys: string[];
  stats: WeeklyStatsResult;
}

export interface MonthlyAttendanceResponse {
  monthKey: string;
  monthLabel: string;
  previousMonthKey: string;
  nextMonthKey: string;
  currentMonthKey: string;
  todayDateKey: string;
  /** Only students who came at least once this month. */
  stats: WeeklyStatsResult;
  hiddenStudentCount: number;
}

/**
 * Leaves out the date itself, so the list does not reorder while it is marked.
 */
async function getRecentPresentDays(
  dateKey: string
): Promise<Map<string, number>> {
  const rows = await Attendance.aggregate<{
    _id: mongoose.Types.ObjectId;
    count: number;
  }>([
    {
      $match: {
        status: "present",
        dateKey: { $gte: addDaysToDateKey(dateKey, -30), $lt: dateKey },
      },
    },
    { $group: { _id: "$studentId", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [row._id.toString(), row.count]));
}

async function getStreaks(throughDateKey: string): Promise<Map<string, number>> {
  const days = await Attendance.aggregate<{
    _id: string;
    present: mongoose.Types.ObjectId[];
  }>([
    { $match: { dateKey: { $lte: throughDateKey } } },
    {
      $group: {
        _id: "$dateKey",
        present: {
          $push: {
            $cond: [{ $eq: ["$status", "present"] }, "$studentId", "$$REMOVE"],
          },
        },
      },
    },
    { $sort: { _id: -1 } },
  ]);
  return calculateStreaks(
    days.map((day) => day.present.map((id) => id.toString()))
  );
}

/** First day each student counts from: added, or first marked if earlier. */
async function getFirstMarkedDates(): Promise<Map<string, string>> {
  const rows = await Attendance.aggregate<{
    _id: mongoose.Types.ObjectId;
    first: string;
  }>([{ $group: { _id: "$studentId", first: { $min: "$dateKey" } } }]);
  return new Map(rows.map((row) => [row._id.toString(), row.first]));
}

function getJoinedDateKey(
  student: { _id: mongoose.Types.ObjectId; createdAt: Date },
  firstMarked: Map<string, string>
): string {
  const created = getDateKey(student.createdAt);
  const first = firstMarked.get(student._id.toString());
  return first && first < created ? first : created;
}

/**
 * One mark makes everyone else absent that day, so a slip onto a day that has
 * not happened yet must not be saved.
 */
export function assertNotFutureDate(dateKey: string): void {
  if (dateKey > getTodayDateKey()) {
    throw new ApiError(
      400,
      "Attendance cannot be marked for a future date.",
      "FUTURE_DATE"
    );
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export async function getDailyAttendance(
  requestedDateKey?: string
): Promise<DailyAttendanceResponse> {
  await connectToDatabase();
  const todayDateKey = getTodayDateKey();
  const dateKey = requestedDateKey ?? todayDateKey;

  const [activeStudents, records, firstMarked, recentPresent, streaks] =
    await Promise.all([
      Student.find({ isActive: true })
        .sort({ normalizedName: 1, createdAt: 1 })
        .lean(),
      Attendance.find({ dateKey }).lean(),
      getFirstMarkedDates(),
      getRecentPresentDays(dateKey),
      getStreaks(addDaysToDateKey(dateKey, -1)),
    ]);

  const activeIds = new Set(activeStudents.map((s) => s._id.toString()));
  const extraHistoricalStudentIds = records
    .map((r) => r.studentId.toString())
    .filter((id) => !activeIds.has(id));

  const historicalInactiveStudents =
    extraHistoricalStudentIds.length > 0
      ? await Student.find({ _id: { $in: extraHistoricalStudentIds } })
          .sort({ normalizedName: 1, createdAt: 1 })
          .lean()
      : [];

  const adminIds = Array.from(
    new Set(records.map((r) => r.updatedBy.toString()))
  );
  const admins =
    adminIds.length > 0
      ? await Admin.find({ _id: { $in: adminIds } })
          .select("name")
          .lean()
      : [];
  const adminNameMap = new Map(
    admins.map((a) => [a._id.toString(), a.name])
  );

  const recordByStudentId = new Map(
    records.map((r) => [r.studentId.toString(), r])
  );
  const combinedStudents = [...activeStudents, ...historicalInactiveStudents];
  const rows = applyAbsentByDefault<DailyAttendanceRow>(combinedStudents.map((student) => {
    const id = student._id.toString();
    const record = recordByStudentId.get(id);
    return {
      studentId: id,
      studentName: student.name,
      studentAddress: student.address ?? "",
      studentIsActive: student.isActive,
      recentPresentDays: recentPresent.get(id) ?? 0,
      streakBefore: streaks.get(id) ?? 0,
      status: record ? record.status : "unmarked",
      isRecorded: Boolean(record),
      hasJoined: getJoinedDateKey(student, firstMarked) <= dateKey,
      updatedByName: record
        ? (adminNameMap.get(record.updatedBy.toString()) ?? "Admin")
        : null,
      updatedAt: record ? record.updatedAt.toISOString() : null,
    };
  })).sort(
    (a, b) =>
      Number(b.studentIsActive) - Number(a.studentIsActive) ||
      b.recentPresentDays - a.recentPresentDays
  );

  const counts = calculateDailyCounts(rows);

  return {
    dateKey,
    todayDateKey,
    isToday: dateKey === todayDateKey,
    counts,
    rows,
  };
}

export async function markAttendance(input: {
  studentId: string;
  dateKey: string;
  status: "present" | "absent";
  adminId: string;
}): Promise<{
  studentId: string;
  dateKey: string;
  status: "present" | "absent";
  updatedByName: string;
  updatedAt: string;
}> {
  assertNotFutureDate(input.dateKey);
  await connectToDatabase();

  const [student, admin] = await Promise.all([
    Student.findById(input.studentId).select("_id isActive").lean(),
    Admin.findById(input.adminId).select("_id name isActive").lean(),
  ]);

  if (!student) {
    throw new ApiError(404, "Student not found.", "STUDENT_NOT_FOUND");
  }
  if (!admin || !admin.isActive) {
    throw new ApiError(401, "Administrator session is invalid.", "UNAUTHORIZED");
  }

  const studentObjectId = new mongoose.Types.ObjectId(input.studentId);
  const adminObjectId = new mongoose.Types.ObjectId(input.adminId);

  const performUpsert = () =>
    Attendance.findOneAndUpdate(
      { studentId: studentObjectId, dateKey: input.dateKey },
      {
        $set: {
          status: input.status,
          updatedBy: adminObjectId,
        },
        $setOnInsert: {
          studentId: studentObjectId,
          dateKey: input.dateKey,
          createdBy: adminObjectId,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    ).lean();

  let updated;
  try {
    updated = await performUpsert();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      updated = await performUpsert();
    } else {
      throw error;
    }
  }

  if (!updated) {
    throw new ApiError(500, "Could not save attendance.", "SAVE_FAILED");
  }

  return {
    studentId: updated.studentId.toString(),
    dateKey: updated.dateKey,
    status: updated.status,
    updatedByName: admin.name,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function bulkMarkPresent(input: {
  dateKey: string;
  adminId: string;
}): Promise<{ updatedCount: number; dateKey: string }> {
  assertNotFutureDate(input.dateKey);
  await connectToDatabase();

  const [activeStudents, admin] = await Promise.all([
    Student.find({ isActive: true }).select("_id").lean(),
    Admin.findById(input.adminId).select("_id isActive").lean(),
  ]);

  if (!admin || !admin.isActive) {
    throw new ApiError(401, "Administrator session is invalid.", "UNAUTHORIZED");
  }

  if (activeStudents.length === 0) {
    return { updatedCount: 0, dateKey: input.dateKey };
  }

  const adminObjectId = new mongoose.Types.ObjectId(input.adminId);
  const operations = activeStudents.map((student) => ({
    updateOne: {
      filter: { studentId: student._id, dateKey: input.dateKey },
      update: {
        $set: {
          status: "present" as const,
          updatedBy: adminObjectId,
        },
        $setOnInsert: {
          studentId: student._id,
          dateKey: input.dateKey,
          createdBy: adminObjectId,
        },
      },
      upsert: true,
    },
  }));

  try {
    await Attendance.bulkWrite(operations, { ordered: false });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      await Attendance.bulkWrite(operations, { ordered: false });
    } else {
      throw error;
    }
  }

  return {
    updatedCount: activeStudents.length,
    dateKey: input.dateKey,
  };
}

/** Undo a day that was marked by mistake: removes every mark on that date. */
export async function clearAttendanceDay(
  dateKey: string
): Promise<{ deletedCount: number; dateKey: string }> {
  await connectToDatabase();
  const { deletedCount } = await Attendance.deleteMany({ dateKey });
  return { deletedCount, dateKey };
}

async function getRangeStats(
  dateKeys: string[],
  todayDateKey: string
): Promise<WeeklyStatsResult> {
  const lastDateKey = dateKeys[dateKeys.length - 1]!;
  const [activeStudents, records, firstMarked, streaks] = await Promise.all([
    Student.find({ isActive: true })
      .sort({ normalizedName: 1, createdAt: 1 })
      .lean(),
    Attendance.find({
      dateKey: { $gte: dateKeys[0], $lte: lastDateKey },
    }).lean(),
    getFirstMarkedDates(),
    getStreaks(lastDateKey < todayDateKey ? lastDateKey : todayDateKey),
  ]);

  const activeIds = new Set(activeStudents.map((s) => s._id.toString()));
  const extraHistoricalStudentIds = Array.from(
    new Set(
      records
        .map((r) => r.studentId.toString())
        .filter((id) => !activeIds.has(id))
    )
  );

  const historicalInactiveStudents =
    extraHistoricalStudentIds.length > 0
      ? await Student.find({ _id: { $in: extraHistoricalStudentIds } })
          .sort({ normalizedName: 1, createdAt: 1 })
          .lean()
      : [];

  const allStudents: WeeklyStudentInput[] = [
    ...activeStudents,
    ...historicalInactiveStudents,
  ].map((s) => ({
    id: s._id.toString(),
    name: s.name,
    address: s.address ?? "",
    isActive: s.isActive,
    joinedDateKey: getJoinedDateKey(s, firstMarked),
    deactivatedDateKey: s.deactivatedAt ? getDateKey(s.deactivatedAt) : null,
  }));

  return calculateWeeklyStats({
    students: allStudents,
    records: records.map((r) => ({
      studentId: r.studentId.toString(),
      dateKey: r.dateKey,
      status: r.status,
    })),
    weekDateKeys: dateKeys,
    todayDateKey,
    streaks,
  });
}

export async function getWeeklyAttendance(
  requestedWeekStart?: string
): Promise<WeeklyAttendanceResponse> {
  await connectToDatabase();
  const todayDateKey = getTodayDateKey();
  const currentWeekStart = getWeekStartDateKey(todayDateKey);
  const weekStart = requestedWeekStart
    ? getWeekStartDateKey(requestedWeekStart)
    : currentWeekStart;
  const weekEnd = getWeekEndDateKey(weekStart);
  const weekDateKeys = getWeekDateKeys(weekStart);

  const stats = await getRangeStats(weekDateKeys, todayDateKey);

  return {
    weekStart,
    weekEnd,
    weekRangeLabel: formatWeekRange(weekStart),
    previousWeekStart: addDaysToDateKey(weekStart, -7),
    nextWeekStart: addDaysToDateKey(weekStart, 7),
    todayDateKey,
    isCurrentWeek: weekStart === currentWeekStart,
    weekDateKeys,
    stats,
  };
}

export async function getMonthlyAttendance(
  requestedMonthKey?: string,
  options: { includeAddresses?: boolean } = {}
): Promise<MonthlyAttendanceResponse> {
  await connectToDatabase();
  const todayDateKey = getTodayDateKey();
  const currentMonthKey = getMonthKey(todayDateKey);
  const monthKey = requestedMonthKey ?? currentMonthKey;

  const all = await getRangeStats(getMonthDateKeys(monthKey), todayDateKey);
  const attended = all.students.filter((student) => student.presentDays > 0);
  const totalPresent = attended.reduce((sum, s) => sum + s.presentDays, 0);
  const totalAbsent = attended.reduce((sum, s) => sum + s.absentDays, 0);

  return {
    monthKey,
    monthLabel: formatMonth(monthKey),
    previousMonthKey: addMonthsToMonthKey(monthKey, -1),
    nextMonthKey: addMonthsToMonthKey(monthKey, 1),
    currentMonthKey,
    todayDateKey,
    stats: {
      // Home addresses are only for signed-in admins.
      students: options.includeAddresses
        ? attended
        : attended.map((student) => ({ ...student, address: "" })),
      dayCounts: all.dayCounts.map((day, index) => ({
        ...day,
        absent: attended.filter((s) => s.days[index]?.status === "absent")
          .length,
      })),
      totalPresent,
      totalAbsent,
      groupPercentage: calculateAttendancePercentage(totalPresent, totalAbsent),
    },
    hiddenStudentCount: all.students.length - attended.length,
  };
}

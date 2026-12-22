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
} from "@/lib/dates/timezone";
import { ApiError } from "@/lib/http/responses";
import {
  calculateDailyCounts,
  calculateWeeklyStats,
  type AttendanceStatus,
  type DailyCounts,
  type WeeklyStatsResult,
  type WeeklyStudentInput,
} from "@/services/attendance-stats";

export interface DailyAttendanceRow {
  studentId: string;
  studentName: string;
  studentAddress: string;
  studentIsActive: boolean;
  status: AttendanceStatus;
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

  const [activeStudents, records] = await Promise.all([
    Student.find({ isActive: true })
      .sort({ normalizedName: 1, createdAt: 1 })
      .lean(),
    Attendance.find({ dateKey }).lean(),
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
  const statusByStudentId = new Map<"present" | "absent" extends never ? never : string, "present" | "absent">(
    records.map((r) => [r.studentId.toString(), r.status])
  );

  const combinedStudents = [...activeStudents, ...historicalInactiveStudents];
  const rows: DailyAttendanceRow[] = combinedStudents.map((student) => {
    const id = student._id.toString();
    const record = recordByStudentId.get(id);
    return {
      studentId: id,
      studentName: student.name,
      studentAddress: student.address ?? "",
      studentIsActive: student.isActive,
      status: record ? record.status : "unmarked",
      updatedByName: record
        ? (adminNameMap.get(record.updatedBy.toString()) ?? "Admin")
        : null,
      updatedAt: record ? record.updatedAt.toISOString() : null,
    };
  });

  const counts = calculateDailyCounts(
    activeStudents.map((s) => s._id.toString()),
    statusByStudentId
  );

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

  const [activeStudents, records] = await Promise.all([
    Student.find({ isActive: true })
      .sort({ normalizedName: 1, createdAt: 1 })
      .lean(),
    Attendance.find({
      dateKey: { $gte: weekStart, $lte: weekEnd },
    }).lean(),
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
    createdDateKey: getDateKey(s.createdAt),
    deactivatedDateKey: s.deactivatedAt ? getDateKey(s.deactivatedAt) : null,
  }));

  const stats = calculateWeeklyStats({
    students: allStudents,
    records: records.map((r) => ({
      studentId: r.studentId.toString(),
      dateKey: r.dateKey,
      status: r.status,
    })),
    weekDateKeys,
    todayDateKey,
  });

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

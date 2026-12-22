import { connectToDatabase } from "@/lib/db/mongoose";
import { Attendance } from "@/models/Attendance";
import { Student } from "@/models/Student";
import { Admin } from "@/models/Admin";
import { getTodayDateKey } from "@/lib/dates/timezone";
import {
  getDailyAttendance,
  getWeeklyAttendance,
  type WeeklyAttendanceResponse,
} from "@/services/attendance.service";
import type { DailyCounts } from "@/services/attendance-stats";

export interface RecentActivityItem {
  id: string;
  studentName: string;
  studentAddress: string;
  dateKey: string;
  status: "present" | "absent";
  updatedByName: string;
  updatedAt: string;
}

export interface DashboardSummary {
  todayDateKey: string;
  todayCounts: DailyCounts;
  weekly: WeeklyAttendanceResponse;
  recentActivity: RecentActivityItem[];
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  await connectToDatabase();
  const todayDateKey = getTodayDateKey();

  const [daily, weekly, recentRecords] = await Promise.all([
    getDailyAttendance(todayDateKey),
    getWeeklyAttendance(),
    Attendance.find({})
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const studentIds = Array.from(
    new Set(recentRecords.map((r) => r.studentId.toString()))
  );
  const adminIds = Array.from(
    new Set(recentRecords.map((r) => r.updatedBy.toString()))
  );

  const [students, admins] = await Promise.all([
    studentIds.length > 0
      ? Student.find({ _id: { $in: studentIds } }).select("name address").lean()
      : [],
    adminIds.length > 0
      ? Admin.find({ _id: { $in: adminIds } }).select("name").lean()
      : [],
  ]);

  const studentMap = new Map(
    students.map((s) => [
      s._id.toString(),
      { name: s.name, address: s.address ?? "" },
    ])
  );
  const adminMap = new Map(admins.map((a) => [a._id.toString(), a.name]));

  const recentActivity: RecentActivityItem[] = recentRecords.map((rec) => {
    const studentInfo = studentMap.get(rec.studentId.toString());
    return {
      id: rec._id.toString(),
      studentName: studentInfo?.name ?? "Student",
      studentAddress: studentInfo?.address ?? "",
      dateKey: rec.dateKey,
      status: rec.status,
      updatedByName: adminMap.get(rec.updatedBy.toString()) ?? "Admin",
      updatedAt: rec.updatedAt.toISOString(),
    };
  });

  return {
    todayDateKey,
    todayCounts: daily.counts,
    weekly,
    recentActivity,
  };
}

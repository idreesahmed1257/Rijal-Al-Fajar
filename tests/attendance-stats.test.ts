import { describe, it, expect } from "vitest";
import {
  calculateAttendancePercentage,
  calculateDailyCounts,
  calculateWeeklyStats,
} from "@/services/attendance-stats";
import { getWeekDateKeys } from "@/lib/dates/timezone";

describe("Attendance statistics calculations", () => {
  it("calculates daily counts accurately without exceeding total", () => {
    const activeIds = ["s1", "s2", "s3", "s4"];
    const records = new Map<string, "present" | "absent">([
      ["s1", "present"],
      ["s2", "absent"],
      ["s5", "present"],
    ]);

    expect(calculateDailyCounts(activeIds, records)).toEqual({
      total: 4,
      present: 1,
      absent: 1,
      unmarked: 2,
    });
  });

  it("returns null percentage when no days are marked and excludes unmarked days", () => {
    expect(calculateAttendancePercentage(0, 0)).toBeNull();
    expect(calculateAttendancePercentage(3, 1)).toBe(75);
    expect(calculateAttendancePercentage(2, 1)).toBe(67);
    expect(calculateAttendancePercentage(0, 3)).toBe(0);
  });

  it("does not count future dates as unmarked in the current week", () => {
    const weekDateKeys = getWeekDateKeys("2026-12-21");
    const todayDateKey = "2026-12-23";

    const result = calculateWeeklyStats({
      students: [
        {
          id: "s1",
          name: "Ahmad",
          isActive: true,
          createdDateKey: "2026-12-01",
          deactivatedDateKey: null,
        },
        {
          id: "s2",
          name: "Hamza",
          isActive: true,
          createdDateKey: "2026-12-22",
          deactivatedDateKey: null,
        },
      ],
      records: [
        { studentId: "s1", dateKey: "2026-12-21", status: "present" },
        { studentId: "s1", dateKey: "2026-12-22", status: "absent" },
        { studentId: "s2", dateKey: "2026-12-22", status: "present" },
      ],
      weekDateKeys,
      todayDateKey,
    });

    const ahmad = result.students[0]!;
    const hamza = result.students[1]!;

    expect(ahmad.presentDays).toBe(1);
    expect(ahmad.absentDays).toBe(1);
    expect(ahmad.unmarkedDays).toBe(1);
    expect(ahmad.attendancePercentage).toBe(50);

    expect(hamza.presentDays).toBe(1);
    expect(hamza.absentDays).toBe(0);
    expect(hamza.unmarkedDays).toBe(1);
    expect(hamza.attendancePercentage).toBe(100);

    expect(result.totalPresent).toBe(2);
    expect(result.totalAbsent).toBe(1);
    expect(result.totalUnmarked).toBe(2);
    expect(result.groupPercentage).toBe(67);
  });

  it("respects deactivation date when computing past-week unmarked days", () => {
    const weekDateKeys = getWeekDateKeys("2026-12-14");
    const todayDateKey = "2026-12-22";

    const result = calculateWeeklyStats({
      students: [
        {
          id: "s1",
          name: "Yusuf",
          isActive: false,
          createdDateKey: "2026-12-01",
          deactivatedDateKey: "2026-12-16",
        },
      ],
      records: [
        { studentId: "s1", dateKey: "2026-12-14", status: "present" },
      ],
      weekDateKeys,
      todayDateKey,
    });

    const yusuf = result.students[0]!;
    expect(yusuf.presentDays).toBe(1);
    expect(yusuf.absentDays).toBe(0);
    expect(yusuf.unmarkedDays).toBe(2);
    expect(yusuf.attendancePercentage).toBe(100);
  });
});

import { describe, it, expect } from "vitest";
import {
  applyAbsentByDefault,
  calculateAttendancePercentage,
  calculateDailyCounts,
  calculateStreaks,
  calculateWeeklyStats,
  getStreakOnDay,
  type DayRow,
} from "@/services/attendance-stats";
import { getWeekDateKeys } from "@/lib/dates/timezone";

const row = (overrides: Partial<DayRow> = {}): DayRow => ({
  studentIsActive: true,
  status: "unmarked",
  isRecorded: false,
  hasJoined: true,
  ...overrides,
});

describe("Attendance statistics calculations", () => {
  it("makes everyone else absent once one student is marked", () => {
    const rows = applyAbsentByDefault([
      row({ status: "present", isRecorded: true }),
      row(),
      row({ hasJoined: false }),
    ]);
    expect(rows.map((r) => r.status)).toEqual(["present", "absent", "unmarked"]);
    expect(calculateDailyCounts(rows)).toEqual({
      total: 3,
      present: 1,
      absent: 1,
    });
  });

  it("leaves a day alone when nobody was marked, and undoes the default", () => {
    const taken = applyAbsentByDefault([
      row({ status: "present", isRecorded: true }),
      row(),
    ]);
    const undone = applyAbsentByDefault([row(), taken[1]!]);
    expect(undone.map((r) => r.status)).toEqual(["unmarked", "unmarked"]);
  });

  it("does not count inactive students in the daily totals", () => {
    expect(
      calculateDailyCounts([
        row({ status: "present", isRecorded: true }),
        row({ status: "present", isRecorded: true, studentIsActive: false }),
      ])
    ).toEqual({ total: 1, present: 1, absent: 0 });
  });

  it("counts streaks back from the newest day until the first miss", () => {
    const streaks = calculateStreaks([
      ["ali", "bilal"],
      ["ali"],
      ["ali", "bilal", "omar"],
    ]);
    expect(Object.fromEntries(streaks)).toEqual({ ali: 3, bilal: 1 });
    expect(calculateStreaks([[], ["ali"]]).size).toBe(0);
  });

  it("grows the streak when present and ends it when absent", () => {
    const on = (status: DayRow["status"]) =>
      getStreakOnDay({ status, streakBefore: 19 });
    expect([on("present"), on("unmarked"), on("absent")]).toEqual([20, 19, 0]);
  });

  it("returns null percentage when there is nothing to count", () => {
    expect(calculateAttendancePercentage(0, 0)).toBeNull();
    expect(calculateAttendancePercentage(3, 1)).toBe(75);
    expect(calculateAttendancePercentage(2, 1)).toBe(67);
    expect(calculateAttendancePercentage(0, 3)).toBe(0);
  });

  it("counts absences only on taken days since the student joined", () => {
    const result = calculateWeeklyStats({
      students: [
        {
          id: "s1",
          name: "Ahmad",
          isActive: true,
          joinedDateKey: "2026-12-01",
          deactivatedDateKey: null,
        },
        {
          id: "s2",
          name: "Hamza",
          isActive: true,
          joinedDateKey: "2026-12-22",
          deactivatedDateKey: null,
        },
      ],
      records: [
        { studentId: "s1", dateKey: "2026-12-21", status: "present" },
        { studentId: "s2", dateKey: "2026-12-22", status: "present" },
      ],
      weekDateKeys: getWeekDateKeys("2026-12-21"),
      todayDateKey: "2026-12-23",
    });

    // 21st: Hamza had not joined. 22nd: Ahmad missed it. 23rd: not taken.
    const byId = (id: string) =>
      result.students.find((student) => student.studentId === id);
    expect(byId("s1")).toMatchObject({
      presentDays: 1,
      absentDays: 1,
      attendancePercentage: 50,
    });
    expect(byId("s2")).toMatchObject({
      presentDays: 1,
      absentDays: 0,
      attendancePercentage: 100,
    });
    expect(result).toMatchObject({
      totalPresent: 2,
      totalAbsent: 1,
      groupPercentage: 67,
    });
  });

  it("stops counting absences after a student is deactivated", () => {
    const student = { name: "x", isActive: true, joinedDateKey: "2026-12-01" };
    const result = calculateWeeklyStats({
      students: [
        {
          ...student,
          id: "s1",
          isActive: false,
          deactivatedDateKey: "2026-12-15",
        },
        { ...student, id: "s2", deactivatedDateKey: null },
      ],
      records: ["2026-12-14", "2026-12-15", "2026-12-16"].map((dateKey) => ({
        studentId: "s2",
        dateKey,
        status: "present" as const,
      })),
      weekDateKeys: getWeekDateKeys("2026-12-14"),
      todayDateKey: "2026-12-22",
    });
    // The regular student is listed first.
    expect(result.students.map((s) => [s.studentId, s.absentDays])).toEqual([
      ["s2", 0],
      ["s1", 2],
    ]);
  });
});

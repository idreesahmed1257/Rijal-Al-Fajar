import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { resetDatabaseCache } from "@/lib/db/mongoose";
import {
  addMonthsToMonthKey,
  getMonthDateKeys,
  isValidMonthKey,
} from "@/lib/dates/timezone";
import { initializeOwnerAccount } from "@/services/admin.service";
import { createStudent } from "@/services/student.service";
import {
  clearAttendanceDay,
  getDailyAttendance,
  getMonthlyAttendance,
  markAttendance,
} from "@/services/attendance.service";

describe("Month helpers", () => {
  it("handles month lengths and year boundaries", () => {
    expect(getMonthDateKeys("2024-02")).toHaveLength(29);
    expect(getMonthDateKeys("2026-12").at(-1)).toBe("2026-12-31");
    expect(addMonthsToMonthKey("2026-12", 1)).toBe("2027-01");
    expect(addMonthsToMonthKey("2026-01", -1)).toBe("2025-12");
    expect(isValidMonthKey("2026-13")).toBe(false);
  });
});

describe("Monthly attendance", () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    resetDatabaseCache();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    resetDatabaseCache();
    await mongoServer.stop();
  });

  it("counts from the first mark, hides students who never came, and clears a day", async () => {
    const { id: adminId } = await initializeOwnerAccount({
      name: "Owner",
      email: "owner@example.com",
      password: "Password123!",
      skipSecretCheck: true,
    });
    const add = async (name: string) =>
      (await createStudent({ name, address: "Secret Street" })).id;
    const [regular, late, never] = [
      await add("Regular"),
      await add("Late"),
      await add("Never"),
    ];
    const mark = (
      studentId: string,
      dateKey: string,
      status: "present" | "absent" = "present"
    ) => markAttendance({ studentId, dateKey, status, adminId });
    await mark(regular, "2026-11-02");
    await mark(regular, "2026-11-03");
    await mark(regular, "2026-11-05");
    await mark(late, "2026-11-03");
    await mark(never, "2026-11-02", "absent");

    const month = await getMonthlyAttendance("2026-11");
    expect(
      month.stats.students.map((s) => [s.name, s.presentDays, s.absentDays])
    ).toEqual([
      ["Regular", 3, 0],
      ["Late", 1, 1],
    ]);
    expect(month.hiddenStudentCount).toBe(1);
    // Nov 4 was never taken, so it does not break the streak.
    expect(month.stats.students.map((s) => s.streak)).toEqual([3, 0]);
    const streaksBefore = async (dateKey: string) =>
      Object.fromEntries(
        (await getDailyAttendance(dateKey)).rows.map((r) => [
          r.studentName,
          r.streakBefore,
        ])
      );
    expect(await streaksBefore("2026-11-05")).toEqual({
      Regular: 2,
      Late: 1,
      Never: 0,
    });
    expect(month.stats).toMatchObject({
      totalPresent: 4,
      totalAbsent: 1,
      groupPercentage: 80,
    });
    expect(JSON.stringify(month)).not.toContain("Secret Street");
    const forAdmin = await getMonthlyAttendance("2026-11", {
      includeAddresses: true,
    });
    expect(forAdmin.stats.students[0]?.address).toBe("Secret Street");

    // Regulars lead the marking sheet, and marking a day does not reorder it.
    const names = async () =>
      (await getDailyAttendance("2026-11-06")).rows.map((r) => r.studentName);
    expect(await names()).toEqual(["Regular", "Late", "Never"]);
    await mark(never, "2026-11-06");
    expect(await names()).toEqual(["Regular", "Late", "Never"]);
    await clearAttendanceDay("2026-11-06");

    await clearAttendanceDay("2026-11-05");
    const cleared = await getMonthlyAttendance("2026-11");
    expect(cleared.stats.totalAbsent).toBe(0);
    expect(cleared.stats.totalPresent).toBe(3);
  });

  it("refuses to mark a future date", async () => {
    await expect(
      markAttendance({
        studentId: "a".repeat(24),
        adminId: "a".repeat(24),
        dateKey: "2999-01-01",
        status: "present",
      })
    ).rejects.toThrow(/future date/);
  });
});

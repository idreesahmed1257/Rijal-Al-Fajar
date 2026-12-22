import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { resetDatabaseCache } from "@/lib/db/mongoose";
import { Admin } from "@/models/Admin";
import { Student } from "@/models/Student";
import { Attendance } from "@/models/Attendance";
import {
  authenticateAdmin,
  createAdmin,
  deactivateAdmin,
  initializeOwnerAccount,
} from "@/services/admin.service";
import {
  activateStudent,
  createStudent,
  deactivateStudent,
  listStudents,
  updateStudent,
} from "@/services/student.service";
import {
  bulkMarkPresent,
  getDailyAttendance,
  getWeeklyAttendance,
  markAttendance,
} from "@/services/attendance.service";
import { getDashboardSummary } from "@/services/dashboard.service";
import { getTodayDateKey } from "@/lib/dates/timezone";

let mongoServer: MongoMemoryServer;

describe("End-to-end MongoDB service flows", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    process.env.APP_TIMEZONE = "Asia/Karachi";
    process.env.OWNER_SETUP_SECRET = "super-secret-setup-token";
    resetDatabaseCache();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    resetDatabaseCache();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Admin.deleteMany({}),
        Student.deleteMany({}),
        Attendance.deleteMany({}),
      ]);
    }
  });

  it("enforces secure owner setup, multi-admin access, and admin deactivation", async () => {
    await expect(
      initializeOwnerAccount({
        setupSecret: "wrong-secret",
        name: "Owner One",
        email: "owner@example.com",
        password: "Password123!",
      })
    ).rejects.toThrow("Invalid setup secret.");

    const owner = await initializeOwnerAccount({
      setupSecret: "super-secret-setup-token",
      name: "Owner One",
      email: "owner@example.com",
      password: "Password123!",
    });
    expect(owner.role).toBe("owner");

    await expect(
      initializeOwnerAccount({
        setupSecret: "super-secret-setup-token",
        name: "Second Owner",
        email: "owner2@example.com",
        password: "Password123!",
      })
    ).rejects.toThrow("An owner account already exists.");

    const secondAdmin = await createAdmin({
      name: "Bilal Admin",
      email: "bilal@example.com",
      password: "Password123!",
    });
    expect(secondAdmin.role).toBe("admin");

    const signedIn = await authenticateAdmin({
      email: "BILAL@example.com",
      password: "Password123!",
    });
    expect(signedIn.id).toBe(secondAdmin.id);

    await deactivateAdmin(secondAdmin.id, owner.id);
    await expect(
      authenticateAdmin({
        email: "bilal@example.com",
        password: "Password123!",
      })
    ).rejects.toThrow(/deactivated/i);
  });

  it("manages students, duplicate checks, deactivation, and historical preservation", async () => {
    const owner = await initializeOwnerAccount({
      name: "Owner",
      email: "owner@example.com",
      password: "Password123!",
      skipSecretCheck: true,
    });

    const student1 = await createStudent({
      name: "  Zaid Ali  ",
      address: "House 12, Street 4",
    });
    expect(student1.name).toBe("Zaid Ali");

    await expect(
      createStudent({ name: "zaid   ali" })
    ).rejects.toThrow(/already exists/i);

    const student2 = await createStudent({
      name: "Zaid Ali",
      address: "Block B",
      allowDuplicate: true,
    });
    expect(student2.id).not.toBe(student1.id);

    const updated = await updateStudent(student1.id, {
      name: "Zaid Ali Khan",
      address: "House 14",
    });
    expect(updated.name).toBe("Zaid Ali Khan");

    const today = getTodayDateKey();
    await markAttendance({
      studentId: student1.id,
      dateKey: today,
      status: "present",
      adminId: owner.id,
    });

    await deactivateStudent(student1.id);
    const activeOnly = await listStudents({ includeInactive: false });
    expect(activeOnly.map((s) => s.id)).toEqual([student2.id]);

    const dailyToday = await getDailyAttendance(today);
    expect(dailyToday.counts.total).toBe(1);
    const historicalRow = dailyToday.rows.find((r) => r.studentId === student1.id);
    expect(historicalRow?.status).toBe("present");
    expect(historicalRow?.studentIsActive).toBe(false);

    await activateStudent(student1.id);
    const activeAgain = await listStudents({ includeInactive: false });
    expect(activeAgain.length).toBe(2);
  });

  it("prevents duplicate attendance records, tracks multi-admin attribution, and aligns dashboard & weekly stats", async () => {
    const owner = await initializeOwnerAccount({
      name: "Imran Owner",
      email: "imran@example.com",
      password: "Password123!",
      skipSecretCheck: true,
    });
    const admin2 = await createAdmin({
      name: "Tariq Admin",
      email: "tariq@example.com",
      password: "Password123!",
    });

    const s1 = await createStudent({ name: "Omar" });
    const s2 = await createStudent({ name: "Saad" });
    const today = getTodayDateKey();

    await Promise.all([
      markAttendance({
        studentId: s1.id,
        dateKey: today,
        status: "present",
        adminId: owner.id,
      }),
      markAttendance({
        studentId: s1.id,
        dateKey: today,
        status: "present",
        adminId: owner.id,
      }),
    ]);

    const countForS1 = await Attendance.countDocuments({
      studentId: s1.id,
      dateKey: today,
    });
    expect(countForS1).toBe(1);

    await markAttendance({
      studentId: s1.id,
      dateKey: today,
      status: "absent",
      adminId: admin2.id,
    });

    const storedRecord = await Attendance.findOne({
      studentId: s1.id,
      dateKey: today,
    }).lean();
    expect(storedRecord?.createdBy.toString()).toBe(owner.id);
    expect(storedRecord?.updatedBy.toString()).toBe(admin2.id);
    expect(storedRecord?.status).toBe("absent");

    const dailyBeforeBulk = await getDailyAttendance(today);
    expect(dailyBeforeBulk.counts).toEqual({
      total: 2,
      present: 0,
      absent: 1,
      unmarked: 1,
    });
    const omarRow = dailyBeforeBulk.rows.find((r) => r.studentId === s1.id);
    expect(omarRow?.updatedByName).toBe("Tariq Admin");

    const bulkResult = await bulkMarkPresent({
      dateKey: today,
      adminId: owner.id,
    });
    expect(bulkResult.updatedCount).toBe(2);

    const [dashboard, weekly] = await Promise.all([
      getDashboardSummary(),
      getWeeklyAttendance(),
    ]);

    expect(dashboard.todayCounts).toEqual({
      total: 2,
      present: 2,
      absent: 0,
      unmarked: 0,
    });
    expect(dashboard.weekly.stats.groupPercentage).toBe(
      weekly.stats.groupPercentage
    );
    expect(weekly.stats.groupPercentage).toBe(100);
    expect(weekly.stats.students.find((s) => s.studentId === s2.id)?.presentDays).toBe(1);
  });
});

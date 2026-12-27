import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import mongoose from "mongoose";
import { NextRequest } from "next/server";
import { MongoMemoryServer } from "mongodb-memory-server";
import { resetDatabaseCache } from "@/lib/db/mongoose";
import { Student } from "@/models/Student";
import { initializeOwnerAccount } from "@/services/admin.service";
import { getDailyAttendance } from "@/services/attendance.service";

const session = vi.hoisted(() => ({ adminId: "" }));
vi.mock("@/lib/auth/session", () => ({
  requireAdmin: async () => ({ id: session.adminId }),
}));

import { POST } from "@/app/api/students/route";

let mongoServer: MongoMemoryServer;

function addStudent(body: Record<string, unknown>) {
  return POST(
    new NextRequest("http://localhost/api/students", {
      method: "POST",
      body: JSON.stringify(body),
    })
  );
}

describe("Adding a student from the attendance sheet", () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri();
    resetDatabaseCache();
    const owner = await initializeOwnerAccount({
      name: "Owner",
      email: "owner@example.com",
      password: "Password123!",
      skipSecretCheck: true,
    });
    session.adminId = owner.id;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    resetDatabaseCache();
    await mongoServer.stop();
  });

  it("creates the student and marks them Present on the chosen date only", async () => {
    const response = await addStudent({
      name: "Musa",
      address: "Street 5",
      markPresentOn: "2026-12-20",
    });
    expect(response.status).toBe(201);

    const chosen = await getDailyAttendance("2026-12-20");
    expect(chosen.rows).toMatchObject([
      {
        studentName: "Musa",
        studentAddress: "Street 5",
        status: "present",
        updatedByName: "Owner",
      },
    ]);
    const nextDay = await getDailyAttendance("2026-12-21");
    expect(nextDay.rows[0]?.status).toBe("unmarked");
  });

  it("saves nothing when the date is invalid", async () => {
    const response = await addStudent({
      name: "Ghost",
      markPresentOn: "2026-02-30",
    });
    expect(response.status).toBe(400);
    expect(await Student.countDocuments({ name: "Ghost" })).toBe(0);
  });

  it("refuses a future date without saving the student", async () => {
    const response = await addStudent({
      name: "Early",
      markPresentOn: "2999-01-01",
    });
    expect(response.status).toBe(400);
    expect(await Student.countDocuments({ name: "Early" })).toBe(0);
  });

  it("does not count a new student absent on days before they joined", async () => {
    const response = await addStudent({ name: "Isa" });
    expect(response.status).toBe(201);
    const daily = await getDailyAttendance("2026-12-20");
    expect(daily.rows.find((r) => r.studentName === "Isa")?.status).toBe(
      "unmarked"
    );
  });
});

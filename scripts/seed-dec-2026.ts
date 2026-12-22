import "dotenv/config";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db/mongoose";
import { Admin } from "@/models/Admin";
import { Student } from "@/models/Student";
import { Attendance } from "@/models/Attendance";
import { normalizeName } from "@/lib/utils/normalize";

interface SeedStudentEntry {
  name: string;
  address: string;
  presentDays: number[];
  absentDays: number[];
  expectedPresent: number;
  expectedAbsent: number;
}

function range(start: number, end: number): number[] {
  const days: number[] = [];
  for (let d = start; d <= end; d += 1) {
    days.push(d);
  }
  return days;
}

const DEC_2026_SEED: SeedStudentEntry[] = [
  {
    name: "Hashir Kamran",
    address: "144.E",
    presentDays: [...range(1, 16), ...range(18, 22)],
    absentDays: [17],
    expectedPresent: 21,
    expectedAbsent: 1,
  },
  {
    name: "Muhammad bin Salman",
    address: "84.D",
    presentDays: [...range(1, 8), ...range(10, 13), 17, 19, 20, 22],
    absentDays: [9, 14, 15, 16, 18, 21],
    expectedPresent: 16,
    expectedAbsent: 6,
  },
  {
    name: "Mahd Bin Salman",
    address: "84.D",
    presentDays: [...range(1, 7), ...range(11, 13), 17, 19, 20, 22],
    absentDays: [8, 9, 10, 14, 15, 16, 18, 21],
    expectedPresent: 14,
    expectedAbsent: 8,
  },
  {
    name: "M. Bin Salman",
    address: "128.D",
    presentDays: [1, 2, ...range(4, 9), ...range(11, 17), 20, 21],
    absentDays: [3, 10, 18, 19],
    expectedPresent: 17,
    expectedAbsent: 4,
  },
  {
    name: "Ibrahim bin Salman",
    address: "128.D",
    presentDays: [1, 2, ...range(4, 9), ...range(11, 17), 20, 21],
    absentDays: [3, 10, 18, 19],
    expectedPresent: 17,
    expectedAbsent: 4,
  },
  {
    name: "Shayan Waqas",
    address: "",
    presentDays: [17, 18, 19, 20],
    absentDays: [],
    expectedPresent: 4,
    expectedAbsent: 0,
  },
  {
    name: "Ibrahim (son of Shazia)",
    address: "",
    presentDays: [],
    absentDays: [],
    expectedPresent: 0,
    expectedAbsent: 0,
  },
  {
    name: "Sultan",
    address: "146.A",
    presentDays: [1, 3, 6, 9, 11],
    absentDays: [2, 4, 5, 7, 8, 10, 12, 13, 14, 15],
    expectedPresent: 5,
    expectedAbsent: 10,
  },
  {
    name: "Nawfal",
    address: "52.B",
    presentDays: [],
    absentDays: [],
    expectedPresent: 0,
    expectedAbsent: 0,
  },
  {
    name: "Nayel",
    address: "52.B",
    presentDays: [],
    absentDays: [],
    expectedPresent: 0,
    expectedAbsent: 0,
  },
  {
    name: "Ameer M. Wahid",
    address: "50.A",
    presentDays: [...range(1, 4), ...range(6, 22)],
    absentDays: [5],
    expectedPresent: 21,
    expectedAbsent: 1,
  },
  {
    name: "Hassan",
    address: "SD313",
    presentDays: [],
    absentDays: [],
    expectedPresent: 0,
    expectedAbsent: 0,
  },
  {
    name: "Mursal",
    address: "43.B",
    presentDays: [9, 15, 21],
    absentDays: [14],
    expectedPresent: 3,
    expectedAbsent: 1,
  },
  {
    name: "Zaki",
    address: "",
    presentDays: [9],
    absentDays: [],
    expectedPresent: 1,
    expectedAbsent: 0,
  },
  {
    name: "Abdul Hadi",
    address: "",
    presentDays: [9],
    absentDays: [],
    expectedPresent: 1,
    expectedAbsent: 0,
  },
  {
    name: "Muhammad Ayub",
    address: "97.D",
    presentDays: [...range(1, 4), ...range(7, 9), ...range(13, 22)],
    absentDays: [5, 6, 10, 11, 12],
    expectedPresent: 17,
    expectedAbsent: 5,
  },
  {
    name: "Amaan",
    address: "",
    presentDays: [],
    absentDays: [],
    expectedPresent: 0,
    expectedAbsent: 0,
  },
  {
    name: "Asad",
    address: "43.C",
    presentDays: range(10, 22),
    absentDays: [],
    expectedPresent: 13,
    expectedAbsent: 0,
  },
  {
    name: "Mariam",
    address: "43.C",
    presentDays: [],
    absentDays: [],
    expectedPresent: 0,
    expectedAbsent: 0,
  },
  {
    name: "Saad Feroze",
    address: "27.A",
    presentDays: range(10, 22),
    absentDays: [9],
    expectedPresent: 13,
    expectedAbsent: 1,
  },
  {
    name: "Syed M. Shaheen",
    address: "",
    presentDays: [12, 13, 14],
    absentDays: [],
    expectedPresent: 3,
    expectedAbsent: 0,
  },
  {
    name: "Ali Haider",
    address: "128.A",
    presentDays: range(11, 22),
    absentDays: [],
    expectedPresent: 12,
    expectedAbsent: 0,
  },
  {
    name: "Hashir Faisal",
    address: "SD-13, Lane 14 C",
    presentDays: [21],
    absentDays: [],
    expectedPresent: 1,
    expectedAbsent: 0,
  },
  {
    name: "Zain Ali",
    address: "31-D",
    presentDays: range(15, 22),
    absentDays: [],
    expectedPresent: 8,
    expectedAbsent: 0,
  },
  {
    name: "Subhan Raza",
    address: "",
    presentDays: [22],
    absentDays: [],
    expectedPresent: 1,
    expectedAbsent: 0,
  },
];

function validateSeedData(): void {
  for (const entry of DEC_2026_SEED) {
    if (entry.presentDays.length !== entry.expectedPresent) {
      throw new Error(
        `Present count mismatch for ${entry.name}: got ${entry.presentDays.length}, expected ${entry.expectedPresent}`
      );
    }
    if (entry.absentDays.length !== entry.expectedAbsent) {
      throw new Error(
        `Absent count mismatch for ${entry.name}: got ${entry.absentDays.length}, expected ${entry.expectedAbsent}`
      );
    }
    const overlap = entry.presentDays.filter((d) =>
      entry.absentDays.includes(d)
    );
    if (overlap.length > 0) {
      throw new Error(
        `Overlapping present/absent days for ${entry.name}: ${overlap.join(", ")}`
      );
    }
  }
}

function toDec2026DateKey(day: number): string {
  return `2026-12-${String(day).padStart(2, "0")}`;
}

async function main() {
  validateSeedData();
  await connectToDatabase();

  const admin =
    (await Admin.findOne({ role: "owner", isActive: true }).lean()) ??
    (await Admin.findOne({ isActive: true }).lean());

  if (!admin) {
    throw new Error(
      "No active administrator found. Run `npm run setup-owner` first before seeding attendance."
    );
  }

  const seedCreatedAt = new Date("2026-12-01T00:00:00.000Z");
  let studentsCreated = 0;
  let studentsUpdated = 0;
  let attendanceUpserted = 0;

  for (const entry of DEC_2026_SEED) {
    const normalized = normalizeName(entry.name);
    let student = await Student.findOne({ normalizedName: normalized });

    if (!student) {
      student = await Student.create({
        name: entry.name,
        normalizedName: normalized,
        address: entry.address,
        isActive: true,
        deactivatedAt: null,
        createdAt: seedCreatedAt,
        updatedAt: seedCreatedAt,
      });
      studentsCreated += 1;
    } else {
      let changed = false;
      if (entry.address && !student.address) {
        student.address = entry.address;
        changed = true;
      }
      if (!student.isActive) {
        student.isActive = true;
        student.deactivatedAt = null;
        changed = true;
      }
      if (changed) {
        await student.save();
        studentsUpdated += 1;
      }
    }

    const ops = [
      ...entry.presentDays.map((day) => ({
        updateOne: {
          filter: { studentId: student._id, dateKey: toDec2026DateKey(day) },
          update: {
            $set: {
              status: "present" as const,
              updatedBy: admin._id,
            },
            $setOnInsert: {
              studentId: student._id,
              dateKey: toDec2026DateKey(day),
              createdBy: admin._id,
            },
          },
          upsert: true,
        },
      })),
      ...entry.absentDays.map((day) => ({
        updateOne: {
          filter: { studentId: student._id, dateKey: toDec2026DateKey(day) },
          update: {
            $set: {
              status: "absent" as const,
              updatedBy: admin._id,
            },
            $setOnInsert: {
              studentId: student._id,
              dateKey: toDec2026DateKey(day),
              createdBy: admin._id,
            },
          },
          upsert: true,
        },
      })),
    ];

    if (ops.length > 0) {
      await Attendance.bulkWrite(ops, { ordered: false });
      attendanceUpserted += ops.length;
    }
  }

  console.log(
    `Seed complete: ${studentsCreated} students created, ${studentsUpdated} updated, ${attendanceUpserted} Dec 2026 attendance records upserted (attributed to ${admin.name}).`
  );
}

main()
  .catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "Failed to seed data.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => undefined);
  });

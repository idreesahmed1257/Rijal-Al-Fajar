import { describe, it, expect } from "vitest";
import { buildMonthlyAttendanceCsv } from "@/lib/export/attendance-csv";
import type { MonthlyAttendanceResponse } from "@/services/attendance.service";

function student(name: string) {
  return {
    studentId: name,
    name,
    address: "Secret Street",
    days: [
      { dateKey: "2026-11-01", status: "present" },
      { dateKey: "2026-11-02", status: "absent" },
      { dateKey: "2026-11-03", status: "unmarked" },
    ],
    presentDays: 1,
    absentDays: 1,
  };
}

function csvFor(...names: string[]): string {
  return buildMonthlyAttendanceCsv({
    stats: {
      students: names.map(student),
      dayCounts: ["2026-11-01", "2026-11-02", "2026-11-03"].map((dateKey) => ({
        dateKey,
      })),
    },
  } as unknown as MonthlyAttendanceResponse);
}

describe("Monthly CSV", () => {
  it("writes a row per student with every day and the totals", () => {
    expect(csvFor("Ali", "علی")).toBe(
      "\uFEFFName,2026-11-01,2026-11-02,2026-11-03,Present,Absent\r\n" +
        "Ali,P,A,,1,1\r\n" +
        "علی,P,A,,1,1\r\n"
    );
  });

  it("escapes separators and quotes, and defuses formulas", () => {
    const csv = csvFor('Khan, "Bilal"', "=1+1");
    expect(csv).toContain('\r\n"Khan, ""Bilal""",P');
    expect(csv).toContain("\r\n'=1+1,P");
  });

  it("never includes home addresses", () => {
    expect(csvFor("Ali")).not.toContain("Secret Street");
  });
});

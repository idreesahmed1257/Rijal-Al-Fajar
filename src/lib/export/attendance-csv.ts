import type { MonthlyAttendanceResponse } from "@/services/attendance.service";

const STATUS_CODES = { present: "P", absent: "A", unmarked: "" } as const;

function csvCell(value: string | number): string {
  let text = String(value);
  // A name starting with one of these would run as a formula in Excel.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Like the PNG, this leaves out home addresses because the file gets shared. */
export function buildMonthlyAttendanceCsv(
  data: MonthlyAttendanceResponse
): string {
  const { students, dayCounts } = data.stats;
  const rows: (string | number)[][] = [
    ["Name", ...dayCounts.map((day) => day.dateKey), "Present", "Absent"],
    ...students.map((student) => [
      student.name,
      ...student.days.map((cell) => STATUS_CODES[cell.status]),
      student.presentDays,
      student.absentDays,
    ]),
  ];
  // The byte order mark makes Excel read Urdu and Arabic names correctly.
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

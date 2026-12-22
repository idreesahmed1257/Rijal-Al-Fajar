import { describe, it, expect } from "vitest";
import {
  addDaysToDateKey,
  formatWeekRange,
  getDateKey,
  getWeekDateKeys,
  getWeekEndDateKey,
  getWeekStartDateKey,
  isValidDateKey,
} from "@/lib/dates/timezone";

describe("Asia/Karachi timezone and calendar utilities", () => {
  it("converts UTC timestamps accurately across Asia/Karachi midnight boundary", () => {
    const beforeKarachiMidnight = new Date("2026-12-21T18:59:59.000Z");
    const afterKarachiMidnight = new Date("2026-12-21T19:00:00.000Z");

    expect(getDateKey(beforeKarachiMidnight, "Asia/Karachi")).toBe("2026-12-21");
    expect(getDateKey(afterKarachiMidnight, "Asia/Karachi")).toBe("2026-12-22");
  });

  it("computes Monday through Sunday week boundaries accurately", () => {
    expect(getWeekStartDateKey("2026-12-22")).toBe("2026-12-21");
    expect(getWeekEndDateKey("2026-12-22")).toBe("2026-12-27");

    expect(getWeekStartDateKey("2026-12-21")).toBe("2026-12-21");
    expect(getWeekStartDateKey("2026-12-27")).toBe("2026-12-21");

    const weekKeys = getWeekDateKeys("2026-12-22");
    expect(weekKeys).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
  });

  it("handles year boundaries in week ranges and day arithmetic", () => {
    expect(addDaysToDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateKey("2027-01-01", -1)).toBe("2026-12-31");
    expect(getWeekStartDateKey("2027-01-01")).toBe("2026-12-28");
    expect(getWeekEndDateKey("2027-01-01")).toBe("2027-01-03");
    expect(formatWeekRange("2026-12-28")).toContain("2026");
    expect(formatWeekRange("2026-12-28")).toContain("2027");
  });

  it("validates date keys strictly", () => {
    expect(isValidDateKey("2026-12-22")).toBe(true);
    expect(isValidDateKey("2024-02-29")).toBe(true);
    expect(isValidDateKey("2026-02-29")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("22-12-2026")).toBe(false);
    expect(isValidDateKey("not-a-date")).toBe(false);
  });
});

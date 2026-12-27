import { getConfiguredTimezone } from "@/config/app";

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const WEEKDAY_SHORT_LABELS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const WEEKDAY_SINGLE_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

export function getDateKey(
  date: Date = new Date(),
  timeZone: string = getConfiguredTimezone()
): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(
  now: Date = new Date(),
  timeZone: string = getConfiguredTimezone()
): string {
  return getDateKey(now, timeZone);
}

export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function parseDateKey(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Invalid dateKey: ${dateKey}`);
  }
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  return {
    year: Number(yearStr),
    month: Number(monthStr),
    day: Number(dayStr),
  };
}

function formatUtcDateToKey(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKey(dateKey);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatUtcDateToKey(utc);
}

export function getMondayIndex(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey);
  const utcDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return (utcDay + 6) % 7;
}

export function getWeekStartDateKey(dateKey: string): string {
  const offset = getMondayIndex(dateKey);
  return addDaysToDateKey(dateKey, -offset);
}

export function getWeekEndDateKey(weekStartKey: string): string {
  const normalizedStart = getWeekStartDateKey(weekStartKey);
  return addDaysToDateKey(normalizedStart, 6);
}

export function getWeekDateKeys(weekStartKey: string): string[] {
  const normalizedStart = getWeekStartDateKey(weekStartKey);
  return Array.from({ length: 7 }, (_, index) =>
    addDaysToDateKey(normalizedStart, index)
  );
}

export function compareDateKeys(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function formatDateKeyLong(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateKeyFull(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatDateKeyShort(dateKey: string): string {
  const { year, month, day } = parseDateKey(dateKey);
  const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatWeekRange(weekStartKey: string): string {
  const startKey = getWeekStartDateKey(weekStartKey);
  const endKey = getWeekEndDateKey(startKey);
  const start = parseDateKey(startKey);
  const end = parseDateKey(endKey);

  if (start.year === end.year) {
    return `${formatDateKeyShort(startKey)} – ${formatDateKeyShort(endKey)}, ${end.year}`;
  }
  return `${formatDateKeyShort(startKey)}, ${start.year} – ${formatDateKeyShort(endKey)}, ${end.year}`;
}

/** Month keys are "YYYY-MM". */
export function isValidMonthKey(value: string): boolean {
  return /^\d{4}-\d{2}$/.test(value) && isValidDateKey(`${value}-01`);
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function addMonthsToMonthKey(monthKey: string, delta: number): string {
  const { year, month } = parseDateKey(`${monthKey}-01`);
  return getMonthKey(
    formatUtcDateToKey(new Date(Date.UTC(year, month - 1 + delta, 1)))
  );
}

export function getMonthDateKeys(monthKey: string): string[] {
  const { year, month } = parseDateKey(`${monthKey}-01`);
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: dayCount }, (_, index) =>
    addDaysToDateKey(`${monthKey}-01`, index)
  );
}

export function formatMonth(monthKey: string): string {
  const { year, month } = parseDateKey(`${monthKey}-01`);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1, 12)));
}

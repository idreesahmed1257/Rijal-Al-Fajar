export const APP_CONFIG = {
  name: "Fajr Attendance",
  shortName: "Fajr Attendance",
  description: "Mobile-first daily and weekly attendance management for our Fajr prayer group.",
  greeting: "Assalamu Alaikum",
  defaultTimezone: "Asia/Karachi",
  sessionCookieName: "fajr_session",
  sessionDurationSeconds: 60 * 60 * 24 * 14,
} as const;

export function getConfiguredTimezone(): string {
  const tz = process.env.APP_TIMEZONE?.trim();
  return tz && tz.length > 0 ? tz : APP_CONFIG.defaultTimezone;
}

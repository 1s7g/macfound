/**
 * Dates and times as a McMaster student reads them: in Toronto time.
 *
 * Pages render on the server, and Vercel's servers run on UTC, so plain
 * toLocaleTimeString() put every chat timestamp five hours ahead of the clock
 * on the wall. Everything here names the zone explicitly.
 */

export const CAMPUS_TIME_ZONE = "America/Toronto";

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAMPUS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAMPUS_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

const weekdayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAMPUS_TIME_ZONE,
  weekday: "long",
});

const shortDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAMPUS_TIME_ZONE,
  month: "short",
  day: "numeric",
});

const longDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAMPUS_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

const monthDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAMPUS_TIME_ZONE,
  month: "long",
  day: "numeric",
});

/** "2026-12-15" — the calendar day in Toronto, for grouping. */
export function campusDayKey(date: Date): string {
  return dayKeyFormat.format(date);
}

/** "3:47 p.m." in Toronto time. */
export function campusTime(date: Date): string {
  return timeFormat.format(date);
}

/** The day before a "2026-12-15" key. Works on the calendar, so clock changes can't skew it. */
export function previousDayKey(key: string): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

/** "December 15" in Toronto. */
export function campusMonthDay(date: Date): string {
  return monthDayFormat.format(date);
}

/** Whole calendar days between two Toronto days (b minus a). */
function daysBetween(a: Date, b: Date): number {
  const toUtcMidnight = (d: Date) => Date.parse(`${campusDayKey(d)}T00:00:00Z`);
  return Math.round((toUtcMidnight(b) - toUtcMidnight(a)) / 86_400_000);
}

/**
 * A day divider's label, as messaging apps write them: "Today", "Yesterday",
 * a weekday within the last week, then "Dec 12" — with the year once it's
 * not this year.
 */
export function campusDayLabel(date: Date, now: Date = new Date()): string {
  const ago = daysBetween(date, now);
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  if (ago > 1 && ago < 7) return weekdayFormat.format(date);
  const sameYear = campusDayKey(date).slice(0, 4) === campusDayKey(now).slice(0, 4);
  return (sameYear ? shortDateFormat : longDateFormat).format(date);
}

/** A date in a list or card: "Today", "Yesterday", "4 days ago", then "Dec 12". */
export function campusRelativeDay(date: Date, now: Date = new Date()): string {
  const ago = daysBetween(date, now);
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  if (ago > 1 && ago < 7) return `${ago} days ago`;
  const sameYear = campusDayKey(date).slice(0, 4) === campusDayKey(now).slice(0, 4);
  return (sameYear ? shortDateFormat : longDateFormat).format(date);
}

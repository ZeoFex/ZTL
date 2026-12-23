export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export const DEFAULT_SEAT_LIMIT = 50;
export const SESSION_MINUTES = 60;
export const REMINDER_LEAD_MS = 30 * 60 * 1000;

export type OpenSlot = { dayOfWeek: number; minutes: number; seats?: number };

export function isKnownTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function zonedParts(date: Date, timeZone: string) {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const bag: Record<string, string> = {};
  for (const part of formatted) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  let hour = Number(bag.hour);
  if (hour === 24) hour = 0;
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour,
    minute: Number(bag.minute),
    second: Number(bag.second),
    weekday: WEEKDAY_INDEX[bag.weekday] ?? 0,
  };
}

export function timeZoneOffsetMs(date: Date, timeZone: string) {
  const part = zonedParts(date, timeZone);
  const asUtc = Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second);
  return asUtc - date.getTime();
}

/** Wall-clock date and hour in `timeZone`, returned as a UTC instant. */
export function instantForLocalSlot(
  dateStr: string,
  hour: number,
  minute: number,
  timeZone: string
) {
  const [year, month, day] = dateStr.split("-").map((value) => Number(value));
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  let utc = utcGuess - timeZoneOffsetMs(new Date(utcGuess), timeZone);
  const adjusted = utcGuess - timeZoneOffsetMs(new Date(utc), timeZone);
  if (adjusted !== utc) utc = adjusted;
  return new Date(utc);
}

export function zonedSlot(date: Date, timeZone: string) {
  const part = zonedParts(date, timeZone);
  return { dayOfWeek: part.weekday, minutes: part.hour * 60 + part.minute };
}

export function formatSlotLabel(minutes: number) {
  const hour24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const period = hour24 < 12 ? "AM" : "PM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

export function slotIsOpen(instant: Date, tutorTimeZone: string, open: OpenSlot[]) {
  const slot = zonedSlot(instant, tutorTimeZone);
  const hourStart = Math.floor(slot.minutes / 60) * 60;
  return open.some((row) => row.dayOfWeek === slot.dayOfWeek && row.minutes === hourStart);
}

/**
 * How many students can book this open hour together (1 = a private 1-on-1
 * hour), capped by the tutor's class size. Null when the hour is not open.
 */
export function slotSeats(instant: Date, tutorTimeZone: string, open: OpenSlot[], classSize: number) {
  const slot = zonedSlot(instant, tutorTimeZone);
  const hourStart = Math.floor(slot.minutes / 60) * 60;
  const row = open.find((item) => item.dayOfWeek === slot.dayOfWeek && item.minutes === hourStart);
  if (!row) return null;
  return clampSeats(row.seats ?? 1, classSize);
}

export function clampSeats(seats: number, classSize: number) {
  const cap = Math.max(1, Math.floor(classSize));
  if (!Number.isFinite(seats) || seats < 1) return 1;
  return Math.min(Math.floor(seats), cap);
}

export function listOpenSlotsForDate(params: {
  date: string;
  studentTimeZone: string;
  tutorTimeZone: string;
  open: OpenSlot[];
  now?: Date;
}) {
  const now = params.now ?? new Date();
  const results: { label: string; scheduledAt: string }[] = [];
  for (let hour = 0; hour < 24; hour += 1) {
    const instant = instantForLocalSlot(params.date, hour, 0, params.studentTimeZone);
    if (instant.getTime() < now.getTime() - 60_000) continue;
    if (!slotIsOpen(instant, params.tutorTimeZone, params.open)) continue;
    results.push({ label: formatSlotLabel(hour * 60), scheduledAt: instant.toISOString() });
  }
  return results;
}

export function seatsTaken(participantCount: number) {
  return 1 + Math.max(0, participantCount);
}

export function isSeatFull(participantCount: number, seatLimit: number) {
  return seatsTaken(participantCount) >= seatLimit;
}

export function viewerDate(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function shiftViewerDate(dateStr: string, days: number, timeZone: string) {
  const noon = instantForLocalSlot(dateStr, 12, 0, timeZone);
  return viewerDate(new Date(noon.getTime() + days * 24 * 60 * 60 * 1000), timeZone);
}

/** First bookable hour in the viewer's clock, within the next two weeks. */
export function nextOpenHourLabel(params: {
  open: OpenSlot[];
  tutorTimeZone: string;
  viewerTimeZone: string;
  now?: Date;
}) {
  if (params.open.length === 0) return "No open hours";
  const now = params.now ?? new Date();
  const viewerTimeZone = isKnownTimeZone(params.viewerTimeZone) ? params.viewerTimeZone : "UTC";
  const tutorTimeZone = isKnownTimeZone(params.tutorTimeZone) ? params.tutorTimeZone : "UTC";
  let date = viewerDate(now, viewerTimeZone);
  for (let day = 0; day < 14; day += 1) {
    const slots = listOpenSlotsForDate({
      date,
      studentTimeZone: viewerTimeZone,
      tutorTimeZone,
      open: params.open,
      now,
    });
    const slot = slots[0];
    if (slot) {
      if (day === 0) return `Today, ${slot.label}`;
      if (day === 1) return `Tomorrow, ${slot.label}`;
      const when = new Intl.DateTimeFormat("en-US", {
        timeZone: viewerTimeZone,
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(instantForLocalSlot(date, 12, 0, viewerTimeZone));
      return `${when}, ${slot.label}`;
    }
    date = shiftViewerDate(date, 1, viewerTimeZone);
  }
  return "No open hours";
}

export function isDueForReminder(scheduledAt: Date, reminderSentAt: Date | null, now: Date) {
  if (reminderSentAt) return false;
  const lead = scheduledAt.getTime() - now.getTime();
  return lead > 0 && lead <= REMINDER_LEAD_MS;
}

export function isValidSlotMinute(minutes: number) {
  return Number.isInteger(minutes) && minutes >= 0 && minutes <= 23 * 60 && minutes % 60 === 0;
}

/**
 * Owner asked 2026-12-23: tutors pick any start time (hour, minutes, AM/PM),
 * not only whole hours. Any 5-minute step in the day is allowed.
 */
export const START_MINUTE_STEP = 5;

export function isValidStartMinute(minutes: number) {
  return (
    Number.isInteger(minutes) && minutes >= 0 && minutes < 24 * 60 && minutes % START_MINUTE_STEP === 0
  );
}

/** Classes last at least an hour, so open times on one day must be an hour apart. */
export const MIN_GAP_MINUTES = 60;

export function startsTooClose(minutesList: number[]) {
  const sorted = [...minutesList].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] - sorted[i - 1] < MIN_GAP_MINUTES) return [sorted[i - 1], sorted[i]] as const;
  }
  return null;
}

/** 12-hour clock pick (hour 1-12, minute, AM/PM) to minutes from midnight. */
export function minutesFromClock(hour12: number, minute: number, period: "AM" | "PM") {
  const hour24 = (hour12 % 12) + (period === "PM" ? 12 : 0);
  return hour24 * 60 + minute;
}

/* ── Dated open hours (picked on the tutor's calendar) ─────────────────── */

/** One bookable hour on a real date. `startsAt` is the UTC instant. */
export type DatedHour = { startsAt: Date | string; seats?: number };

const HOUR_MS = 60 * 60 * 1000;
/** How far ahead tutors can open hours, and students can see them. */
export const CALENDAR_DAYS_AHEAD = 120;

function startMs(hour: DatedHour) {
  return new Date(hour.startsAt).getTime();
}

/** The open hour that covers this instant, if any. */
export function datedHourAt(instant: Date, hours: DatedHour[]) {
  const at = instant.getTime();
  return hours.find((hour) => {
    const start = startMs(hour);
    return at >= start && at < start + HOUR_MS;
  });
}

export function datedHourIsOpen(instant: Date, hours: DatedHour[]) {
  return Boolean(datedHourAt(instant, hours));
}

/** Seats for the hour covering `instant`, capped by class size. Null when closed. */
export function datedHourSeats(instant: Date, hours: DatedHour[], classSize: number) {
  const hour = datedHourAt(instant, hours);
  if (!hour) return null;
  return clampSeats(hour.seats ?? 1, classSize);
}

export function formatClockLabel(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** Open hours that start on `date` in the student's clock, soonest first. */
export function listDatedSlotsForDate(params: {
  date: string;
  studentTimeZone: string;
  hours: DatedHour[];
  now?: Date;
}) {
  const now = params.now ?? new Date();
  return params.hours
    .map((hour) => new Date(hour.startsAt))
    .filter((start) => start.getTime() >= now.getTime() - 60_000)
    .filter((start) => viewerDate(start, params.studentTimeZone) === params.date)
    .sort((a, b) => a.getTime() - b.getTime())
    .map((start) => ({
      label: formatClockLabel(start, params.studentTimeZone),
      scheduledAt: start.toISOString(),
    }));
}

/** Dates (YYYY-MM-DD in the viewer's clock) that still have an open hour. */
export function datesWithOpenHours(hours: DatedHour[], timeZone: string, now = new Date()) {
  const dates = new Set<string>();
  for (const hour of hours) {
    const start = new Date(hour.startsAt);
    if (start.getTime() < now.getTime() - 60_000) continue;
    dates.add(viewerDate(start, timeZone));
  }
  return [...dates].sort();
}

/** First bookable hour in the viewer's clock. */
export function nextDatedHourLabel(params: {
  hours: DatedHour[];
  viewerTimeZone: string;
  now?: Date;
}) {
  const now = params.now ?? new Date();
  const zone = isKnownTimeZone(params.viewerTimeZone) ? params.viewerTimeZone : "UTC";
  const next = params.hours
    .map((hour) => new Date(hour.startsAt))
    .filter((start) => start.getTime() >= now.getTime() - 60_000)
    .sort((a, b) => a.getTime() - b.getTime())[0];
  if (!next) return "No open hours";
  const today = viewerDate(now, zone);
  const day = viewerDate(next, zone);
  const label = formatClockLabel(next, zone);
  if (day === today) return `Today, ${label}`;
  if (day === shiftViewerDate(today, 1, zone)) return `Tomorrow, ${label}`;
  const when = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(next);
  return `${when}, ${label}`;
}

/** Weekday (0 = Sunday) of a YYYY-MM-DD date. */
export function weekdayOfDate(dateStr: string) {
  const [year, month, day] = dateStr.split("-").map((value) => Number(value));
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

/** The tutor's default hours for that date's weekday. */
export function defaultHoursForDate(dateStr: string, defaults: OpenSlot[]) {
  const weekday = weekdayOfDate(dateStr);
  return defaults
    .filter((slot) => slot.dayOfWeek === weekday)
    .sort((a, b) => a.minutes - b.minutes)
    .map((slot) => ({ minutes: slot.minutes, seats: slot.seats ?? 1 }));
}

export function isValidDateString(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map((part) => Number(part));
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

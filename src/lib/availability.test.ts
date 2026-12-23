import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_SEAT_LIMIT,
  instantForLocalSlot,
  isDueForReminder,
  isSeatFull,
  listOpenSlotsForDate,
  nextOpenHourLabel,
  seatsTaken,
  slotIsOpen,
  slotSeats,
  zonedSlot,
} from "./availability";

test("a saved hour round-trips through the tutor timezone", () => {
  const instant = instantForLocalSlot("2026-11-16", 10, 0, "Africa/Accra");
  const slot = zonedSlot(instant, "Africa/Accra");
  assert.equal(slot.dayOfWeek, 1);
  assert.equal(slot.minutes, 10 * 60);
  assert.equal(slotIsOpen(instant, "Africa/Accra", [{ dayOfWeek: 1, minutes: 600 }]), true);
  assert.equal(slotIsOpen(instant, "Africa/Accra", [{ dayOfWeek: 1, minutes: 660 }]), false);
});

test("a student in another timezone sees the same hour in their clock", () => {
  const slots = listOpenSlotsForDate({
    date: "2026-11-16",
    studentTimeZone: "America/New_York",
    tutorTimeZone: "Africa/Accra",
    open: [{ dayOfWeek: 1, minutes: 10 * 60 }],
    now: new Date("2026-11-01T00:00:00.000Z"),
  });
  assert.deepEqual(
    slots.map((slot) => slot.label),
    ["5:00 AM"]
  );
  const instant = new Date(slots[0]!.scheduledAt);
  assert.equal(zonedSlot(instant, "Africa/Accra").minutes, 600);
});

test("start-now matches the open hour even after the hour has begun", () => {
  const during = new Date("2026-11-16T10:40:00.000Z");
  assert.equal(slotIsOpen(during, "Africa/Accra", [{ dayOfWeek: 1, minutes: 600 }]), true);
});

test("seat limit counts the primary student and extra students", () => {
  assert.equal(seatsTaken(0), 1);
  assert.equal(seatsTaken(49), 50);
  assert.equal(isSeatFull(49, DEFAULT_SEAT_LIMIT), true);
  assert.equal(isSeatFull(48, DEFAULT_SEAT_LIMIT), false);
});

test("the next open hour is shown in the student's clock", () => {
  const tomorrow = nextOpenHourLabel({
    open: [{ dayOfWeek: 1, minutes: 10 * 60 }],
    tutorTimeZone: "Africa/Accra",
    viewerTimeZone: "America/New_York",
    now: new Date("2026-11-15T12:00:00.000Z"),
  });
  assert.equal(tomorrow, "Tomorrow, 5:00 AM");

  const followingWeek = nextOpenHourLabel({
    open: [{ dayOfWeek: 1, minutes: 10 * 60 }],
    tutorTimeZone: "Africa/Accra",
    viewerTimeZone: "America/New_York",
    now: new Date("2026-11-16T12:00:00.000Z"),
  });
  assert.match(followingWeek, /5:00 AM/);
});

test("a reminder is due only inside the half hour before class", () => {
  const start = new Date("2026-11-16T10:00:00.000Z");
  assert.equal(isDueForReminder(start, null, new Date("2026-11-16T09:40:00.000Z")), true);
  assert.equal(isDueForReminder(start, null, new Date("2026-11-16T09:00:00.000Z")), false);
  assert.equal(
    isDueForReminder(start, new Date("2026-11-16T09:31:00.000Z"), new Date("2026-11-16T09:40:00.000Z")),
    false
  );
});

test("slotSeats: 1-on-1 by default, group seats capped by class size", () => {
  const open = [
    { dayOfWeek: 1, minutes: 9 * 60 },
    { dayOfWeek: 1, minutes: 10 * 60, seats: 8 },
    { dayOfWeek: 1, minutes: 11 * 60, seats: 80 },
  ];
  // Monday 2026-12-14 in UTC
  assert.equal(slotSeats(new Date("2026-12-14T09:00:00Z"), "UTC", open, 50), 1);
  assert.equal(slotSeats(new Date("2026-12-14T10:00:00Z"), "UTC", open, 50), 8);
  assert.equal(slotSeats(new Date("2026-12-14T11:00:00Z"), "UTC", open, 50), 50);
  assert.equal(slotSeats(new Date("2026-12-14T12:00:00Z"), "UTC", open, 50), null);
  // 1 seat: the first booking fills a 1-on-1 hour
  assert.equal(isSeatFull(0, 1), true);
  assert.equal(isSeatFull(0, 8), false);
});

test("dated hours: open only on the picked date and hour", async () => {
  const { datedHourIsOpen, datedHourSeats } = await import("./availability");
  const hours = [
    { startsAt: "2026-12-28T10:00:00.000Z", seats: 1 },
    { startsAt: "2026-12-28T11:00:00.000Z", seats: 8 },
  ];
  assert.equal(datedHourIsOpen(new Date("2026-12-28T10:00:00Z"), hours), true);
  assert.equal(datedHourIsOpen(new Date("2026-12-28T10:40:00Z"), hours), true);
  assert.equal(datedHourIsOpen(new Date("2026-12-28T12:00:00Z"), hours), false);
  // Same weekday a week later is NOT open: hours are dated, not weekly.
  assert.equal(datedHourIsOpen(new Date("2027-01-04T10:00:00Z"), hours), false);
  assert.equal(datedHourSeats(new Date("2026-12-28T11:00:00Z"), hours, 5), 5);
  assert.equal(datedHourSeats(new Date("2026-12-28T13:00:00Z"), hours, 5), null);
});

test("listDatedSlotsForDate uses the student's clock and hides past hours", async () => {
  const { listDatedSlotsForDate } = await import("./availability");
  const hours = [
    { startsAt: "2026-12-28T09:00:00.000Z" },
    { startsAt: "2026-12-28T23:00:00.000Z" },
    { startsAt: "2026-12-29T08:00:00.000Z" },
  ];
  // Lagos is UTC+1: 23:00Z on the 28th is midnight on the 29th there.
  const slots = listDatedSlotsForDate({
    date: "2026-12-29",
    studentTimeZone: "Africa/Lagos",
    hours,
    now: new Date("2026-12-28T00:00:00Z"),
  });
  assert.deepEqual(
    slots.map((slot) => slot.scheduledAt),
    ["2026-12-28T23:00:00.000Z", "2026-12-29T08:00:00.000Z"]
  );
  assert.equal(slots[1]?.label, "9:00 AM");
  const later = listDatedSlotsForDate({
    date: "2026-12-28",
    studentTimeZone: "UTC",
    hours,
    now: new Date("2026-12-28T12:00:00Z"),
  });
  assert.deepEqual(later.map((slot) => slot.scheduledAt), ["2026-12-28T23:00:00.000Z"]);
});

test("nextDatedHourLabel and datesWithOpenHours", async () => {
  const { nextDatedHourLabel, datesWithOpenHours } = await import("./availability");
  const now = new Date("2026-12-28T12:00:00Z");
  const hours = [{ startsAt: "2026-12-29T09:00:00.000Z" }, { startsAt: "2027-01-05T15:00:00.000Z" }];
  assert.equal(nextDatedHourLabel({ hours, viewerTimeZone: "UTC", now }), "Tomorrow, 9:00 AM");
  assert.equal(nextDatedHourLabel({ hours: [], viewerTimeZone: "UTC", now }), "No open hours");
  assert.equal(
    nextDatedHourLabel({ hours: [hours[1]!], viewerTimeZone: "UTC", now }),
    "Tue, Jan 5, 3:00 PM"
  );
  assert.deepEqual(datesWithOpenHours(hours, "UTC", now), ["2026-12-29", "2027-01-05"]);
});

test("default hours are picked by weekday", async () => {
  const { defaultHoursForDate, weekdayOfDate, isValidDateString } = await import("./availability");
  assert.equal(weekdayOfDate("2026-12-28"), 1); // Monday
  const defaults = [
    { dayOfWeek: 1, minutes: 900, seats: 4 },
    { dayOfWeek: 1, minutes: 600 },
    { dayOfWeek: 2, minutes: 600 },
  ];
  assert.deepEqual(defaultHoursForDate("2026-12-28", defaults), [
    { minutes: 600, seats: 1 },
    { minutes: 900, seats: 4 },
  ]);
  assert.equal(isValidDateString("2026-02-30"), false);
  assert.equal(isValidDateString("2026-12-28"), true);
});

test("tutors can pick any 5-minute start time with AM or PM", async () => {
  const { minutesFromClock, isValidStartMinute, startsTooClose, formatSlotLabel } = await import("./availability");
  assert.equal(minutesFromClock(12, 0, "AM"), 0);
  assert.equal(minutesFromClock(12, 30, "PM"), 12 * 60 + 30);
  assert.equal(minutesFromClock(7, 45, "PM"), 19 * 60 + 45);
  assert.equal(formatSlotLabel(19 * 60 + 45), "7:45 PM");
  assert.equal(formatSlotLabel(0), "12:00 AM");
  assert.ok(isValidStartMinute(19 * 60 + 45));
  assert.ok(!isValidStartMinute(19 * 60 + 47));
  assert.ok(!isValidStartMinute(24 * 60));
  assert.deepEqual(startsTooClose([600, 630]), [600, 630]);
  assert.equal(startsTooClose([600, 660, 780]), null);
});

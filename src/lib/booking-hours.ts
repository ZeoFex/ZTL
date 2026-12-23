import {
  datedHourIsOpen,
  datedHourSeats,
  datesWithOpenHours,
  isKnownTimeZone,
  isSeatFull,
  isValidStartMinute,
  listDatedSlotsForDate,
  type OpenSlot,
} from "@/lib/availability";
import { tutorParticipantLimit } from "@/lib/participant-limit";
import { prisma } from "@/lib/prisma";

/** Open hours from an hour ago onwards (an hour that has started can still be joined). */
export async function loadOpenHours(tutorId: string, now = new Date()) {
  const rows = await prisma.tutorOpenHour.findMany({
    where: { tutorId, startsAt: { gte: new Date(now.getTime() - 60 * 60 * 1000) } },
    orderBy: { startsAt: "asc" },
    select: { startsAt: true, seats: true },
  });
  return rows.map((row) => ({ startsAt: row.startsAt, seats: row.seats ?? 1 }));
}

/**
 * A tutor's hours. `slots` are the default weekly hours the tutor picks from;
 * `hours` are the dated hours students can actually book.
 */
export async function loadTutorHours(tutorId: string) {
  const [tutor, rows, hours] = await Promise.all([
    prisma.user.findUnique({
      where: { id: tutorId },
      select: { timeZone: true, role: true },
    }),
    prisma.tutorAvailabilitySlot.findMany({
      where: { tutorId },
      orderBy: [{ dayOfWeek: "asc" }, { minutes: "asc" }],
    }),
    loadOpenHours(tutorId),
  ]);
  return {
    tutor,
    timeZone: tutor?.timeZone && isKnownTimeZone(tutor.timeZone) ? tutor.timeZone : "UTC",
    slots: rows.map((row) => ({ dayOfWeek: row.dayOfWeek, minutes: row.minutes, seats: row.seats ?? 1 })),
    hours,
  };
}

export async function openSlotsForStudent(params: {
  tutorId: string;
  date: string;
  studentTimeZone: string;
  now?: Date;
}) {
  const hours = await loadTutorHours(params.tutorId);
  if (!hours.tutor || hours.tutor.role !== "TUTOR") {
    return { error: "Tutor not found" as const, status: 404 as const };
  }
  if (!isKnownTimeZone(params.studentTimeZone)) {
    return { error: "Choose a valid timezone" as const, status: 400 as const };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.date)) {
    return { error: "Choose a valid date" as const, status: 400 as const };
  }

  const now = params.now ?? new Date();
  const listed = listDatedSlotsForDate({
    date: params.date,
    studentTimeZone: params.studentTimeZone,
    hours: hours.hours,
    now,
  });

  const dayStart = new Date(`${params.date}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + 48 * 60 * 60 * 1000);
  const bookings = await prisma.tutoringSession.findMany({
    where: {
      tutorId: params.tutorId,
      shareable: false,
      status: { in: ["SCHEDULED", "ACTIVE"] },
      scheduledAt: { gte: new Date(now.getTime() - 60_000), lte: dayEnd },
    },
    select: {
      scheduledAt: true,
      seatLimit: true,
      _count: { select: { participants: true } },
    },
  });

  const tutorLimit = await tutorParticipantLimit(params.tutorId);
  const slots = listed.map((slot) => {
    const booking = bookings.find((row) => row.scheduledAt.toISOString() === slot.scheduledAt);
    const participantCount = booking?._count.participants ?? 0;
    const hourSeats = datedHourSeats(new Date(slot.scheduledAt), hours.hours, tutorLimit) ?? 1;
    const seatLimit = booking?.seatLimit ?? hourSeats;
    const full = booking ? isSeatFull(participantCount, seatLimit) : false;
    return {
      ...slot,
      seatsTaken: booking ? participantCount + 1 : 0,
      seatLimit,
      oneOnOne: seatLimit <= 1,
      full,
    };
  });

  return {
    timeZone: params.studentTimeZone,
    tutorTimeZone: hours.timeZone,
    published: hours.hours.length > 0,
    seatLimit: tutorLimit,
    startNowOpen: datedHourIsOpen(now, hours.hours),
    openDates: datesWithOpenHours(hours.hours, params.studentTimeZone, now),
    slots,
  };
}

export async function assertHourIsOpen(params: {
  tutorId: string;
  scheduledAt: Date;
  startNow?: boolean;
}) {
  const hours = await loadTutorHours(params.tutorId);
  if (hours.hours.length === 0) {
    return { error: "This tutor has no open hours yet", status: 400 as const };
  }
  const instant = params.startNow ? new Date() : params.scheduledAt;
  if (!params.startNow && instant.getTime() < Date.now() - 60_000) {
    return { error: "Choose a time that has not already passed", status: 400 as const };
  }
  if (!datedHourIsOpen(instant, hours.hours)) {
    return { error: "That hour is not open for this tutor", status: 400 as const };
  }
  return { hours, instant };
}

/** Seats for a class booked into this open hour: 1 for a 1-on-1 hour. */
export async function hourSeatLimit(tutorId: string, instant: Date) {
  const [hours, classSize] = await Promise.all([
    loadOpenHours(tutorId, instant),
    tutorParticipantLimit(tutorId),
  ]);
  return datedHourSeats(instant, hours, classSize) ?? 1;
}

/**
 * Is this open hour already taken? A 1-on-1 hour is taken once one student
 * books it; a group hour once its seats are full. Checked before payment.
 */
export async function openHourIsFull(params: {
  tutorId: string;
  studentId: string;
  scheduledAt: Date;
  startNow?: boolean;
}) {
  if (params.startNow) return false;
  const booked = await prisma.tutoringSession.findFirst({
    where: {
      tutorId: params.tutorId,
      shareable: false,
      status: { in: ["SCHEDULED", "ACTIVE"] },
      scheduledAt: params.scheduledAt,
    },
    select: {
      studentId: true,
      seatLimit: true,
      participants: { select: { studentId: true } },
    },
  });
  if (!booked) return false;
  const alreadyIn =
    booked.studentId === params.studentId ||
    booked.participants.some((row) => row.studentId === params.studentId);
  return !alreadyIn && isSeatFull(booked.participants.length, booked.seatLimit);
}

export function normalizeAvailabilitySlots(slots: OpenSlot[]) {
  const seen = new Set<string>();
  const next: OpenSlot[] = [];
  for (const slot of slots) {
    if (!Number.isInteger(slot.dayOfWeek) || slot.dayOfWeek < 0 || slot.dayOfWeek > 6) {
      return null;
    }
    if (!isValidStartMinute(slot.minutes)) return null;
    const seats = slot.seats ?? 1;
    if (!Number.isInteger(seats) || seats < 1) return null;
    const key = `${slot.dayOfWeek}:${slot.minutes}`;
    if (seen.has(key)) continue;
    seen.add(key);
    next.push({ dayOfWeek: slot.dayOfWeek, minutes: slot.minutes, seats });
  }
  return next;
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import {
  CALENDAR_DAYS_AHEAD,
  clampSeats,
  instantForLocalSlot,
  isKnownTimeZone,
  isValidDateString,
  isValidStartMinute,
  startsTooClose,
  formatSlotLabel,
  shiftViewerDate,
  viewerDate,
} from "@/lib/availability";
import { loadTutorHours } from "@/lib/booking-hours";
import { tutorParticipantLimit } from "@/lib/participant-limit";
import { prisma } from "@/lib/prisma";

const saveSchema = z.object({
  timeZone: z.string().min(1),
  /** Days to set, in the tutor's clock. Each day's hours are replaced by `hours`. */
  dates: z.array(z.string()).min(1).max(62),
  hours: z
    .array(
      z.object({
        minutes: z.number().int(),
        seats: z.number().int().min(1).max(500).optional(),
      })
    )
    .max(24),
});

async function tutorOnly() {
  const session = await auth();
  if (!session?.user?.id || (session.user.role !== "TUTOR" && session.user.role !== "ADMIN")) {
    return null;
  }
  return session.user.id;
}

export async function GET() {
  const tutorId = await tutorOnly();
  if (!tutorId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [hours, classSize] = await Promise.all([
      loadTutorHours(tutorId),
      tutorParticipantLimit(tutorId),
    ]);
    const booked = await prisma.tutoringSession.findMany({
      where: {
        tutorId,
        shareable: false,
        status: { in: ["SCHEDULED", "ACTIVE"] },
        scheduledAt: { in: hours.hours.map((hour) => hour.startsAt) },
      },
      select: { scheduledAt: true },
    });
    const bookedAt = new Set(booked.map((row) => row.scheduledAt.toISOString()));
    return NextResponse.json({
      timeZone: hours.tutor?.timeZone ?? null,
      defaults: hours.slots,
      hours: hours.hours.map((hour) => ({
        startsAt: hour.startsAt.toISOString(),
        seats: hour.seats,
        booked: bookedAt.has(hour.startsAt.toISOString()),
      })),
      classSize,
      daysAhead: CALENDAR_DAYS_AHEAD,
    });
  } catch (error) {
    console.error("Load open hours error:", error);
    return NextResponse.json({ error: "Could not load your calendar" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const tutorId = await tutorOnly();
  if (!tutorId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const data = saveSchema.parse(await request.json());
    if (!isKnownTimeZone(data.timeZone)) {
      return NextResponse.json({ error: "Choose a valid timezone" }, { status: 400 });
    }
    const now = new Date();
    const today = viewerDate(now, data.timeZone);
    const lastDay = shiftViewerDate(today, CALENDAR_DAYS_AHEAD, data.timeZone);
    const dates = [...new Set(data.dates)];
    for (const date of dates) {
      if (!isValidDateString(date)) {
        return NextResponse.json({ error: "Choose valid dates" }, { status: 400 });
      }
      if (date < today) {
        return NextResponse.json({ error: "You cannot open hours on a day that has passed" }, { status: 400 });
      }
      if (date > lastDay) {
        return NextResponse.json(
          { error: `You can open hours up to ${CALENDAR_DAYS_AHEAD} days ahead` },
          { status: 400 }
        );
      }
    }
    const seen = new Set<number>();
    for (const hour of data.hours) {
      if (!isValidStartMinute(hour.minutes)) {
        return NextResponse.json({ error: "Choose a time of day in 5-minute steps" }, { status: 400 });
      }
      seen.add(hour.minutes);
    }
    if (seen.size !== data.hours.length) {
      return NextResponse.json({ error: "Each hour can be chosen once" }, { status: 400 });
    }
    const clash = startsTooClose([...seen]);
    if (clash) {
      return NextResponse.json(
        { error: `${formatSlotLabel(clash[0])} and ${formatSlotLabel(clash[1])} overlap. Open times must be at least an hour apart.` },
        { status: 400 }
      );
    }

    const classSize = await tutorParticipantLimit(tutorId);
    const rows: { tutorId: string; startsAt: Date; seats: number }[] = [];
    for (const date of dates) {
      for (const hour of data.hours) {
        const startsAt = instantForLocalSlot(date, Math.floor(hour.minutes / 60), hour.minutes % 60, data.timeZone);
        // Skip hours that have already started today.
        if (startsAt.getTime() <= now.getTime()) continue;
        rows.push({ tutorId, startsAt, seats: clampSeats(hour.seats ?? 1, classSize) });
      }
    }

    await prisma.$transaction([
      prisma.user.update({ where: { id: tutorId }, data: { timeZone: data.timeZone } }),
      ...dates.map((date) =>
        prisma.tutorOpenHour.deleteMany({
          where: {
            tutorId,
            startsAt: {
              gte: instantForLocalSlot(date, 0, 0, data.timeZone),
              lt: instantForLocalSlot(shiftViewerDate(date, 1, data.timeZone), 0, 0, data.timeZone),
            },
          },
        })
      ),
      prisma.tutorOpenHour.createMany({ data: rows, skipDuplicates: true }),
    ]);

    return NextResponse.json({ ok: true, opened: rows.length });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    console.error("Save open hours error:", error);
    return NextResponse.json({ error: "Could not save your hours" }, { status: 500 });
  }
}

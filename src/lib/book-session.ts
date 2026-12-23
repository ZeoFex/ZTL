import { randomBytes } from "crypto";
import { getAppBaseUrl } from "@/lib/app-url";
import { isSeatFull } from "@/lib/availability";
import { hourSeatLimit } from "@/lib/booking-hours";
import { buildSessionIcs } from "@/lib/calendar-ics";
import { sendBookingNotificationEmails } from "@/lib/email/booking";
import { getOrCreateConversation } from "@/lib/messaging";
import { displayUserName } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";

type Person = {
  id: string;
  email: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  timeZone?: string | null;
};

const personSelect = {
  id: true,
  email: true,
  name: true,
  firstName: true,
  lastName: true,
  timeZone: true,
} as const;

export async function loadPeople(studentId: string, tutorId: string) {
  const [student, tutor] = await Promise.all([
    prisma.user.findUnique({ where: { id: studentId }, select: personSelect }),
    prisma.user.findUnique({ where: { id: tutorId }, select: personSelect }),
  ]);
  return { student, tutor };
}

export type BookResult =
  | {
      ok: true;
      sessionId: string;
      roomId: string;
      classroomUrl: string;
      grouped: boolean;
      alreadyBooked: boolean;
    }
  | { ok: false; error: string; status: number };

async function emailBooking(params: {
  student: Person;
  tutor: Person;
  sessionId: string;
  roomId: string;
  title: string;
  subject: string;
  scheduledAt: Date;
  durationMinutes?: number;
  timeZone?: string | null;
}) {
  const tutorName = displayUserName(params.tutor);
  const classroomUrl = `${getAppBaseUrl()}/classroom/${params.roomId}`;
  try {
    await sendBookingNotificationEmails({
      student: { email: params.student.email, name: displayUserName(params.student) },
      tutor: { email: params.tutor.email, name: tutorName },
      title: params.title,
      subject: params.subject,
      scheduledAt: params.scheduledAt,
      classroomUrl,
      timeZone: params.timeZone ?? undefined,
      ics: buildSessionIcs({
        uid: params.sessionId,
        title: params.title,
        start: params.scheduledAt,
        durationMinutes: params.durationMinutes,
        url: classroomUrl,
        description: `${params.subject} with ${tutorName}`,
      }),
    });
  } catch (error) {
    reportError("booking-email", error);
  }
}

/**
 * Book a student into a tutor's open hour. The tutor sets each hour as 1-on-1
 * (one student, then it closes) or group (students share one class up to the
 * hour's seats). Open hours are checked by the caller.
 */
export async function bookOpenSlot(params: {
  student: Person;
  tutor: Person;
  title: string;
  subject: string;
  scheduledAt: Date;
  startNow?: boolean;
  timeZone?: string | null;
}): Promise<BookResult> {
  const { student, tutor, title, subject, scheduledAt } = params;

  const shared = params.startNow
    ? null
    : await prisma.tutoringSession.findFirst({
        where: {
          tutorId: tutor.id,
          shareable: false,
          status: { in: ["SCHEDULED", "ACTIVE"] },
          scheduledAt,
        },
        include: { participants: { select: { studentId: true } } },
      });

  if (shared) {
    const alreadyIn =
      shared.studentId === student.id ||
      shared.participants.some((participant) => participant.studentId === student.id);
    if (!alreadyIn && isSeatFull(shared.participants.length, shared.seatLimit)) {
      return { ok: false, error: "This time is full", status: 409 };
    }
    if (!alreadyIn) {
      await prisma.sessionParticipant.create({
        data: { tutoringSessionId: shared.id, studentId: student.id },
      });
      await getOrCreateConversation(student.id, tutor.id);
      await emailBooking({
        student,
        tutor,
        sessionId: shared.id,
        roomId: shared.roomId,
        title: shared.title ?? title,
        subject,
        scheduledAt: shared.scheduledAt,
        timeZone: params.timeZone,
      });
    }
    return {
      ok: true,
      sessionId: shared.id,
      roomId: shared.roomId,
      classroomUrl: `/classroom/${shared.roomId}`,
      grouped: !alreadyIn,
      alreadyBooked: alreadyIn,
    };
  }

  let created = await prisma.tutoringSession.create({
    data: {
      roomId: `session-${randomBytes(12).toString("hex")}`,
      studentId: student.id,
      tutorId: tutor.id,
      title,
      subject,
      scheduledAt,
      status: "SCHEDULED",
      shareable: false,
      seatLimit: await hourSeatLimit(tutor.id, scheduledAt),
    },
  });

  // Two students may book the same empty hour at once: keep the older class.
  const earlier = await prisma.tutoringSession.findFirst({
    where: {
      tutorId: tutor.id,
      shareable: false,
      scheduledAt,
      status: { in: ["SCHEDULED", "ACTIVE"] },
      id: { not: created.id },
      createdAt: { lt: created.createdAt },
    },
  });
  if (earlier) {
    const occupied = await prisma.tutoringSession.findUnique({
      where: { id: earlier.id },
      select: { seatLimit: true, _count: { select: { participants: true } } },
    });
    if (occupied && isSeatFull(occupied._count.participants, occupied.seatLimit)) {
      await prisma.tutoringSession.delete({ where: { id: created.id } });
      return { ok: false, error: "This time is full", status: 409 };
    }
    await prisma.sessionParticipant.upsert({
      where: {
        tutoringSessionId_studentId: { tutoringSessionId: earlier.id, studentId: student.id },
      },
      create: { tutoringSessionId: earlier.id, studentId: student.id },
      update: {},
    });
    await prisma.tutoringSession.delete({ where: { id: created.id } });
    created = earlier;
  }

  await getOrCreateConversation(student.id, tutor.id);
  await emailBooking({
    student,
    tutor,
    sessionId: created.id,
    roomId: created.roomId,
    title,
    subject,
    scheduledAt: created.scheduledAt,
    timeZone: params.timeZone,
  });

  return {
    ok: true,
    sessionId: created.id,
    roomId: created.roomId,
    classroomUrl: `/classroom/${created.roomId}`,
    grouped: Boolean(earlier),
    alreadyBooked: false,
  };
}

/** Does the tutor already teach during this window? */
export async function tutorHasClash(tutorId: string, start: Date, durationMinutes: number) {
  const clash = await prisma.tutoringSession.findFirst({
    where: {
      tutorId,
      status: { in: ["SCHEDULED", "ACTIVE"] },
      scheduledAt: {
        gt: new Date(start.getTime() - 60 * 60_000),
        lt: new Date(start.getTime() + durationMinutes * 60_000),
      },
    },
    select: { id: true },
  });
  return Boolean(clash);
}

/** Book the 1:1 class for an accepted time request. */
export async function bookRequestedTime(params: {
  timeRequest: {
    id: string;
    subject: string;
    proposedAt: Date;
    durationMinutes: number;
  };
  student: Person;
  tutor: Person;
}): Promise<BookResult> {
  const { timeRequest, student, tutor } = params;
  const title = `${timeRequest.subject} with ${displayUserName(tutor)}`;
  const created = await prisma.tutoringSession.create({
    data: {
      roomId: `session-${randomBytes(12).toString("hex")}`,
      studentId: student.id,
      tutorId: tutor.id,
      title,
      subject: timeRequest.subject,
      scheduledAt: timeRequest.proposedAt,
      durationMinutes: timeRequest.durationMinutes,
      status: "SCHEDULED",
      shareable: false,
      // A requested time is always a private 1-on-1 lesson.
      seatLimit: 1,
    },
  });
  await prisma.sessionTimeRequest.update({
    where: { id: timeRequest.id },
    data: { sessionId: created.id },
  });
  await getOrCreateConversation(student.id, tutor.id);
  await emailBooking({
    student,
    tutor,
    sessionId: created.id,
    roomId: created.roomId,
    title,
    subject: timeRequest.subject,
    scheduledAt: timeRequest.proposedAt,
    durationMinutes: timeRequest.durationMinutes,
    timeZone: student.timeZone,
  });
  return {
    ok: true,
    sessionId: created.id,
    roomId: created.roomId,
    classroomUrl: `/classroom/${created.roomId}`,
    grouped: false,
    alreadyBooked: false,
  };
}

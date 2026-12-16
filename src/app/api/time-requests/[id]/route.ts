import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { getAppBaseUrl } from "@/lib/app-url";
import { buildSessionIcs } from "@/lib/calendar-ics";
import { sendBookingNotificationEmails } from "@/lib/email/booking";
import { sendTimeRequestDeclined } from "@/lib/email/time-request";
import { getOrCreateConversation } from "@/lib/messaging";
import { tutorParticipantLimit } from "@/lib/participant-limit";
import { displayUserName } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { routes } from "@/lib/routes";
import { actionError } from "@/lib/time-requests";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["accept", "decline", "cancel"]),
  note: z.string().trim().max(500).optional(),
});

const userSelect = {
  id: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  timeZone: true,
} as const;

/** Tutor accepts or declines; student withdraws. Accepting books the class. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { action, note } = parsed.data;

  const { id } = await params;
  const timeRequest = await prisma.sessionTimeRequest.findUnique({ where: { id } });
  if (!timeRequest) return NextResponse.json({ error: "Request not found" }, { status: 404 });

  const denied = actionError({ action, actorId: session.user.id, request: timeRequest });
  if (denied) {
    const mine = session.user.id === timeRequest.studentId || session.user.id === timeRequest.tutorId;
    return NextResponse.json({ error: mine ? denied : "Request not found" }, { status: mine ? 409 : 404 });
  }

  if (action === "cancel") {
    await prisma.sessionTimeRequest.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "CANCELLED", respondedAt: new Date() },
    });
    return NextResponse.json({ ok: true, status: "CANCELLED" });
  }

  const [student, tutor] = await Promise.all([
    prisma.user.findUnique({ where: { id: timeRequest.studentId }, select: userSelect }),
    prisma.user.findUnique({ where: { id: timeRequest.tutorId }, select: userSelect }),
  ]);
  if (!student || !tutor) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  const studentName = displayUserName(student);
  const tutorName = displayUserName(tutor);

  if (action === "decline") {
    const done = await prisma.sessionTimeRequest.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "DECLINED", responseNote: note || null, respondedAt: new Date() },
    });
    if (done.count === 0) {
      return NextResponse.json({ error: "This request has already been answered" }, { status: 409 });
    }
    try {
      await sendTimeRequestDeclined({
        to: student.email,
        studentName,
        tutorName,
        subject: timeRequest.subject,
        proposedAt: timeRequest.proposedAt,
        note: note || null,
        timeZone: student.timeZone,
        bookUrl: `${getAppBaseUrl()}${routes.student.book}`,
      });
    } catch (error) {
      reportError("time-request-email", error);
    }
    return NextResponse.json({ ok: true, status: "DECLINED" });
  }

  // Accept: make sure the tutor is free, then book it.
  const start = timeRequest.proposedAt;
  const clash = await prisma.tutoringSession.findFirst({
    where: {
      tutorId: tutor.id,
      status: { in: ["SCHEDULED", "ACTIVE"] },
      scheduledAt: {
        gt: new Date(start.getTime() - 60 * 60_000),
        lt: new Date(start.getTime() + timeRequest.durationMinutes * 60_000),
      },
    },
    select: { id: true },
  });
  if (clash) {
    return NextResponse.json(
      { error: "You already have a class at that time. Decline and suggest another time." },
      { status: 409 }
    );
  }

  const claimed = await prisma.sessionTimeRequest.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "ACCEPTED", responseNote: note || null, respondedAt: new Date() },
  });
  if (claimed.count === 0) {
    return NextResponse.json({ error: "This request has already been answered" }, { status: 409 });
  }

  const title = `${timeRequest.subject} with ${tutorName}`;
  const created = await prisma.tutoringSession.create({
    data: {
      roomId: `session-${randomBytes(12).toString("hex")}`,
      studentId: student.id,
      tutorId: tutor.id,
      title,
      subject: timeRequest.subject,
      scheduledAt: start,
      status: "SCHEDULED",
      shareable: false,
      seatLimit: await tutorParticipantLimit(tutor.id),
    },
  });
  await prisma.sessionTimeRequest.update({ where: { id }, data: { sessionId: created.id } });
  await getOrCreateConversation(student.id, tutor.id);

  const classroomPath = `/classroom/${created.roomId}`;
  const classroomUrl = `${getAppBaseUrl()}${classroomPath}`;
  try {
    await sendBookingNotificationEmails({
      student: { email: student.email, name: studentName },
      tutor: { email: tutor.email, name: tutorName },
      title,
      subject: timeRequest.subject,
      scheduledAt: start,
      classroomUrl,
      timeZone: student.timeZone,
      ics: buildSessionIcs({
        uid: created.id,
        title,
        start,
        durationMinutes: timeRequest.durationMinutes,
        url: classroomUrl,
        description: `${timeRequest.subject} with ${tutorName}`,
      }),
    });
  } catch (error) {
    reportError("booking-email", error);
  }

  return NextResponse.json({ ok: true, status: "ACCEPTED", sessionId: created.id, classroomUrl: classroomPath });
}

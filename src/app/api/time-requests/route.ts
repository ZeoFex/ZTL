import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { getAppBaseUrl } from "@/lib/app-url";
import { isKnownTimeZone } from "@/lib/availability";
import { sendTimeRequestToTutor } from "@/lib/email/time-request";
import { tutorTeachesSubject } from "@/lib/lectures";
import { displayUserName } from "@/lib/portal-data";
import { priceLesson, tutorCharges } from "@/lib/payments/fees";
import { paymentsEnabled } from "@/lib/payments/paystack";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import {
  isExpired,
  MAX_PENDING_PER_TUTOR,
  proposedTimeError,
  TIME_REQUEST_DURATIONS,
} from "@/lib/time-requests";
import { routes } from "@/lib/routes";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  tutorId: z.string().min(1),
  subject: z.string().trim().min(1).max(120),
  proposedAt: z.string().datetime(),
  durationMinutes: z
    .number()
    .int()
    .refine((value) => (TIME_REQUEST_DURATIONS as readonly number[]).includes(value))
    .default(60),
  message: z.string().trim().max(500).optional(),
  timeZone: z.string().min(1).optional(),
});

const userSelect = {
  id: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  image: true,
  timeZone: true,
} as const;

/** Student asks a tutor for a time. Nothing is booked until the tutor accepts. */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can ask for a time" }, { status: 403 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the time request details" }, { status: 400 });
  const data = parsed.data;

  const proposedAt = new Date(data.proposedAt);
  const timeError = proposedTimeError(proposedAt);
  if (timeError) return NextResponse.json({ error: timeError }, { status: 400 });

  const [tutor, student] = await Promise.all([
    prisma.user.findFirst({
      where: { id: data.tutorId, role: "TUTOR" },
      select: { ...userSelect, tutorProfile: { select: { verificationStatus: true } } },
    }),
    prisma.user.findUnique({ where: { id: session.user.id }, select: userSelect }),
  ]);
  if (!tutor || tutor.tutorProfile?.verificationStatus !== "APPROVED") {
    return NextResponse.json({ error: "This tutor is not taking requests yet" }, { status: 404 });
  }
  if (!student) return NextResponse.json({ error: "Student account not found" }, { status: 404 });
  if (!(await tutorTeachesSubject(tutor.id, data.subject))) {
    return NextResponse.json({ error: "Choose a subject this tutor teaches" }, { status: 400 });
  }

  const pending = await prisma.sessionTimeRequest.count({
    where: { studentId: student.id, tutorId: tutor.id, status: "PENDING", proposedAt: { gt: new Date() } },
  });
  if (pending >= MAX_PENDING_PER_TUTOR) {
    return NextResponse.json(
      { error: "You already have 3 requests waiting for this tutor. Wait for an answer or withdraw one." },
      { status: 429 }
    );
  }

  if (data.timeZone && isKnownTimeZone(data.timeZone)) {
    await prisma.user.update({ where: { id: student.id }, data: { timeZone: data.timeZone } });
  }

  const created = await prisma.sessionTimeRequest.create({
    data: {
      studentId: student.id,
      tutorId: tutor.id,
      subject: data.subject,
      proposedAt,
      durationMinutes: data.durationMinutes,
      message: data.message || null,
    },
  });

  try {
    await sendTimeRequestToTutor({
      to: tutor.email,
      tutorName: displayUserName(tutor),
      studentName: displayUserName(student),
      subject: data.subject,
      proposedAt,
      durationMinutes: data.durationMinutes,
      message: data.message || null,
      timeZone: tutor.timeZone,
      reviewUrl: `${getAppBaseUrl()}${routes.tutor.sessions}`,
    });
  } catch (error) {
    reportError("time-request-email", error);
  }

  return NextResponse.json({ id: created.id, status: created.status }, { status: 201 });
}

/** The signed-in student's or tutor's requests, newest first. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = session.user.role;
  if (role !== "STUDENT" && role !== "TUTOR") {
    return NextResponse.json({ requests: [] });
  }

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const rows = await prisma.sessionTimeRequest.findMany({
    where: {
      ...(role === "TUTOR" ? { tutorId: session.user.id } : { studentId: session.user.id }),
      OR: [{ status: "PENDING" }, { updatedAt: { gte: since } }],
    },
    orderBy: [{ status: "asc" }, { proposedAt: "asc" }],
    take: 50,
  });

  const ids = [...new Set(rows.flatMap((row) => [row.studentId, row.tutorId]))];
  const charging = paymentsEnabled()
    ? await prisma.tutorProfile.findMany({
        where: {
          userId: { in: [...new Set(rows.filter((row) => row.status === "ACCEPTED" && !row.sessionId).map((row) => row.tutorId))] },
        },
        select: { userId: true, hourlyRate: true },
      })
    : [];
  const rateByTutor = new Map(charging.map((row) => [row.userId, row.hourlyRate]));
  const people = await prisma.user.findMany({ where: { id: { in: ids } }, select: userSelect });
  const byId = new Map(people.map((person) => [person.id, person]));
  const now = new Date();

  return NextResponse.json(
    {
      requests: rows.map((row) => {
        const other = byId.get(role === "TUTOR" ? row.studentId : row.tutorId);
        return {
          id: row.id,
          subject: row.subject,
          proposedAt: row.proposedAt.toISOString(),
          durationMinutes: row.durationMinutes,
          message: row.message,
          responseNote: row.responseNote,
          status: isExpired(row, now) ? "EXPIRED" : row.status,
          sessionId: row.sessionId,
          payment: paymentDue(row, rateByTutor.get(row.tutorId), now),
          createdAt: row.createdAt.toISOString(),
          otherName: other ? displayUserName(other) : "Unknown",
          otherImage: other?.image ?? null,
        };
      }),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** An accepted request with no class yet is waiting for the student to pay. */
function paymentDue(
  row: { status: string; sessionId: string | null; proposedAt: Date; durationMinutes: number },
  hourlyRate: number | null | undefined,
  now: Date
) {
  if (row.status !== "ACCEPTED" || row.sessionId || !tutorCharges(hourlyRate)) return null;
  return {
    total: priceLesson(hourlyRate!, row.durationMinutes).totalAmount,
    state: row.proposedAt.getTime() > now.getTime() ? ("due" as const) : ("expired" as const),
  };
}

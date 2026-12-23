import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { getAppBaseUrl } from "@/lib/app-url";
import { isKnownTimeZone } from "@/lib/availability";
import { sendOpenRequestToTutor } from "@/lib/email/time-request";
import { subjectKey } from "@/lib/lectures";
import { MAX_OPEN_PER_STUDENT, MAX_OPEN_REQUEST_EMAILS, openRequestShownStatus } from "@/lib/open-requests";
import { subjectKeysForTutor, subjectsOnOffer, tutorsForSubject } from "@/lib/open-requests-server";
import { displayUserName } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";
import { routes } from "@/lib/routes";
import { proposedTimeError, TIME_REQUEST_DURATIONS } from "@/lib/time-requests";

export const dynamic = "force-dynamic";

const createSchema = z.object({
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

const personSelect = { id: true, name: true, firstName: true, lastName: true, email: true } as const;

/** Student asks every tutor of a subject for a lesson time. The first tutor to take it gets the class. */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can post a request" }, { status: 403 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the request details" }, { status: 400 });
  const data = parsed.data;

  const proposedAt = new Date(data.proposedAt);
  const timeError = proposedTimeError(proposedAt);
  if (timeError) return NextResponse.json({ error: timeError }, { status: 400 });

  const tutors = await tutorsForSubject(data.subject);
  if (tutors.length === 0) {
    return NextResponse.json({ error: `No tutor teaches ${data.subject} on ZTL yet` }, { status: 404 });
  }

  const waiting = await prisma.openSessionRequest.count({
    where: { studentId: session.user.id, status: "OPEN", proposedAt: { gt: new Date() } },
  });
  if (waiting >= MAX_OPEN_PER_STUDENT) {
    return NextResponse.json(
      { error: "You already have 3 open requests. Wait for a tutor to take one, or withdraw one." },
      { status: 429 }
    );
  }

  if (data.timeZone && isKnownTimeZone(data.timeZone)) {
    await prisma.user.update({ where: { id: session.user.id }, data: { timeZone: data.timeZone } });
  }

  const created = await prisma.openSessionRequest.create({
    data: {
      studentId: session.user.id,
      subject: data.subject,
      subjectKey: subjectKey(data.subject),
      proposedAt,
      durationMinutes: data.durationMinutes,
      message: data.message || null,
    },
  });

  const reviewUrl = `${getAppBaseUrl()}${routes.tutor.sessions}`;
  for (const tutor of tutors.slice(0, MAX_OPEN_REQUEST_EMAILS)) {
    try {
      await sendOpenRequestToTutor({
        to: tutor.email,
        tutorName: displayUserName(tutor),
        subject: data.subject,
        proposedAt,
        durationMinutes: data.durationMinutes,
        message: data.message || null,
        timeZone: tutor.timeZone,
        reviewUrl,
      });
    } catch (error) {
      reportError("open-request-email", error);
    }
  }

  return NextResponse.json({ id: created.id, tutorCount: tutors.length }, { status: 201 });
}

/**
 * Students: their own open requests, plus the subjects they can ask for.
 * Tutors: open requests for subjects they teach that nobody has taken yet.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = session.user.role;
  const now = new Date();
  const headers = { "Cache-Control": "no-store" };

  if (role === "TUTOR") {
    const keys = await subjectKeysForTutor(session.user.id);
    if (keys.size === 0) return NextResponse.json({ requests: [] }, { headers });
    const rows = await prisma.openSessionRequest.findMany({
      where: { status: "OPEN", proposedAt: { gt: now }, subjectKey: { in: [...keys] } },
      orderBy: { proposedAt: "asc" },
      take: 50,
    });
    const students = await prisma.user.findMany({
      where: { id: { in: [...new Set(rows.map((row) => row.studentId))] } },
      select: personSelect,
    });
    const byId = new Map(students.map((person) => [person.id, person]));
    return NextResponse.json(
      {
        requests: rows.map((row) => {
          const student = byId.get(row.studentId);
          return {
            id: row.id,
            subject: row.subject,
            proposedAt: row.proposedAt.toISOString(),
            durationMinutes: row.durationMinutes,
            message: row.message,
            status: "OPEN" as const,
            // Only the first name until a tutor takes the class.
            otherName: student?.firstName?.trim() || "A student",
          };
        }),
      },
      { headers }
    );
  }

  if (role !== "STUDENT") return NextResponse.json({ requests: [] }, { headers });

  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const [rows, subjects] = await Promise.all([
    prisma.openSessionRequest.findMany({
      where: { studentId: session.user.id, OR: [{ status: "OPEN" }, { updatedAt: { gte: since } }] },
      orderBy: { proposedAt: "desc" },
      take: 30,
    }),
    subjectsOnOffer(),
  ]);
  const tutors = await prisma.user.findMany({
    where: { id: { in: rows.flatMap((row) => (row.takenById ? [row.takenById] : [])) } },
    select: personSelect,
  });
  const tutorById = new Map(tutors.map((person) => [person.id, person]));

  return NextResponse.json(
    {
      subjects,
      requests: rows.map((row) => {
        const tutor = row.takenById ? tutorById.get(row.takenById) : undefined;
        return {
          id: row.id,
          subject: row.subject,
          proposedAt: row.proposedAt.toISOString(),
          durationMinutes: row.durationMinutes,
          message: row.message,
          status: openRequestShownStatus(row, now),
          otherName: tutor ? displayUserName(tutor) : null,
        };
      }),
    },
    { headers }
  );
}

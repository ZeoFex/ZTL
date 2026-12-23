import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { tutorHasClash } from "@/lib/book-session";
import { openRequestActionError } from "@/lib/open-requests";
import { subjectKeysForTutor } from "@/lib/open-requests-server";
import { prisma } from "@/lib/prisma";
import { finishAcceptedTimeRequest } from "@/lib/time-request-accept";

export const dynamic = "force-dynamic";

const schema = z.object({ action: z.enum(["take", "cancel"]) });

const userSelect = {
  id: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  timeZone: true,
} as const;

/** A tutor takes an open request (first one wins), or the student withdraws it. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { action } = parsed.data;

  const { id } = await params;
  const open = await prisma.openSessionRequest.findUnique({ where: { id } });
  if (!open) return NextResponse.json({ error: "Request not found" }, { status: 404 });

  const actorId = session.user.id;
  const denied = openRequestActionError({ action, actorId, actorRole: session.user.role, request: open });
  if (denied) {
    const canSee = action === "take" ? session.user.role === "TUTOR" : actorId === open.studentId;
    return NextResponse.json({ error: canSee ? denied : "Request not found" }, { status: canSee ? 409 : 404 });
  }

  if (action === "cancel") {
    await prisma.openSessionRequest.updateMany({ where: { id, status: "OPEN" }, data: { status: "CANCELLED" } });
    return NextResponse.json({ ok: true, status: "CANCELLED" });
  }

  if (!(await subjectKeysForTutor(actorId)).has(open.subjectKey)) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }
  if (await tutorHasClash(actorId, open.proposedAt, open.durationMinutes)) {
    return NextResponse.json({ error: "You already have a class at that time." }, { status: 409 });
  }

  const [student, tutor] = await Promise.all([
    prisma.user.findUnique({ where: { id: open.studentId }, select: userSelect }),
    prisma.user.findUnique({ where: { id: actorId }, select: userSelect }),
  ]);
  if (!student || !tutor) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  // First tutor wins: only one update can move the request from OPEN to TAKEN.
  const now = new Date();
  const claimed = await prisma.openSessionRequest.updateMany({
    where: { id, status: "OPEN", proposedAt: { gt: now } },
    data: { status: "TAKEN", takenById: actorId, takenAt: now },
  });
  if (claimed.count === 0) {
    return NextResponse.json({ error: "Another tutor has already taken this class" }, { status: 409 });
  }

  let timeRequest;
  try {
    timeRequest = await prisma.sessionTimeRequest.create({
      data: {
        studentId: open.studentId,
        tutorId: actorId,
        subject: open.subject,
        proposedAt: open.proposedAt,
        durationMinutes: open.durationMinutes,
        message: open.message,
        status: "ACCEPTED",
        respondedAt: now,
      },
    });
    await prisma.openSessionRequest.update({ where: { id }, data: { timeRequestId: timeRequest.id } });
  } catch (error) {
    await prisma.openSessionRequest.updateMany({
      where: { id, takenById: actorId },
      data: { status: "OPEN", takenById: null, takenAt: null },
    });
    throw error;
  }

  const outcome = await finishAcceptedTimeRequest({ timeRequest, student, tutor });
  if (!outcome.ok) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  if (outcome.awaitingPayment) return NextResponse.json({ ok: true, status: "TAKEN", awaitingPayment: true });
  return NextResponse.json({ ok: true, status: "TAKEN", sessionId: outcome.sessionId, classroomUrl: outcome.classroomUrl });
}

import { NextResponse } from "next/server";
import { classAuth, signClassPass } from "@/lib/classroom-pass";
import { markSessionCompleted, participantDisplayName } from "@/lib/classroom-access";
import { closeLiveKitRoom } from "@/lib/livekit-room-admin";
import { resolveClassroomActor } from "@/lib/classroom-connection";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const resolved = await resolveClassroomActor(roomId, request);
  if ("error" in resolved) {
    return NextResponse.json(
      { error: resolved.error, code: resolved.code },
      { status: resolved.status }
    );
  }

  const { actor } = resolved;
  const tutoringSession = actor.session;
  // Signed-in people get a pass so this tab stays this account (see classroom-pass.ts).
  const pass = actor.guest
    ? null
    : signClassPass({
        roomId,
        userId: actor.identity,
        role: (await classAuth(request, roomId))?.user.role ?? "STUDENT",
        name: actor.name,
      });

  return NextResponse.json({
    pass,
    roomId: tutoringSession.roomId,
    title: tutoringSession.title,
    subject: tutoringSession.subject,
    status: tutoringSession.status,
    scheduledAt: tutoringSession.scheduledAt.toISOString(),
    durationMinutes: tutoringSession.durationMinutes ?? 60,
    participantRole: actor.role,
    participantName: actor.name,
    guest: actor.guest,
    shareable: tutoringSession.shareable,
    student: {
      id: tutoringSession.student.id,
      name: participantDisplayName(tutoringSession.student),
      image: tutoringSession.student.image,
    },
    tutor: {
      id: tutoringSession.tutor.id,
      name: participantDisplayName(tutoringSession.tutor),
      image: tutoringSession.tutor.image,
    },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const session = await classAuth(request, (await params).roomId);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await params;
  const body = await request.json().catch(() => ({}));
  const action = typeof body.action === "string" ? body.action : "";

  const tutoringSession = await prisma.tutoringSession.findUnique({
    where: { roomId },
  });

  if (!tutoringSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const isTutor =
    session.user.id === tutoringSession.tutorId ||
    session.user.role === "ADMIN";

  if (action === "end") {
    if (!isTutor) {
      return NextResponse.json(
        { error: "Only the tutor can end the session" },
        { status: 403 }
      );
    }
    await markSessionCompleted(roomId);
    await closeLiveKitRoom(roomId);
    return NextResponse.json({ status: "COMPLETED" });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

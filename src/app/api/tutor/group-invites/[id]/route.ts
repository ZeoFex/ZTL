import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { sendGroupClassBooked } from "@/lib/email/study-group";
import { tutorParticipantLimit } from "@/lib/participant-limit";
import { prisma } from "@/lib/prisma";

const schema = z.object({ action: z.enum(["accept", "decline"]) });

/** The tutor answers a study group's invite. Accepting books a class for every member. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "TUTOR") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const tutorId = session.user.id;
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const invite = await prisma.studyGroupTutorInvite.findUnique({
    where: { id },
    include: {
      group: {
        include: {
          members: { include: { user: { select: { id: true, name: true, email: true, timeZone: true } } } },
        },
      },
      tutor: { select: { name: true } },
    },
  });
  if (!invite || invite.tutorId !== tutorId) {
    return NextResponse.json({ error: "Invite not found" }, { status: 404 });
  }
  if (invite.status !== "PENDING") {
    return NextResponse.json({ error: "This invite was already answered or cancelled" }, { status: 409 });
  }

  // Claim the invite first so a double click can't book two classes.
  const claimed = await prisma.studyGroupTutorInvite.updateMany({
    where: { id, status: "PENDING" },
    data: {
      status: parsed.data.action === "accept" ? "ACCEPTED" : "DECLINED",
      respondedAt: new Date(),
    },
  });
  if (claimed.count !== 1) {
    return NextResponse.json({ error: "This invite was already answered" }, { status: 409 });
  }
  if (parsed.data.action === "decline") return NextResponse.json({ ok: true });

  const scheduledAt =
    invite.scheduledAt.getTime() < Date.now() ? new Date() : invite.scheduledAt;
  const members = invite.group.members.map((member) => member.user);
  const seatLimit = Math.max(await tutorParticipantLimit(tutorId), members.length);
  const created = await prisma.tutoringSession.create({
    data: {
      roomId: `group-${randomBytes(12).toString("hex")}`,
      tutorId,
      // Like other tutor-made group classes, the tutor holds the main seat.
      studentId: tutorId,
      title: `${invite.group.name}: ${invite.subject}`,
      subject: invite.subject,
      scheduledAt,
      durationMinutes: invite.durationMinutes,
      status: "SCHEDULED",
      shareable: false,
      seatLimit,
      studyGroupId: invite.groupId,
      participants: { create: members.map((member) => ({ studentId: member.id })) },
    },
    select: { id: true, roomId: true },
  });
  await prisma.studyGroupTutorInvite.update({
    where: { id },
    data: { tutoringSessionId: created.id },
  });
  await Promise.all(
    members.map((member) =>
      sendGroupClassBooked({
        to: member.email,
        name: member.name ?? "there",
        groupName: invite.group.name,
        tutorName: invite.tutor.name ?? "Your tutor",
        subject: invite.subject,
        scheduledAt,
        roomId: created.roomId,
        timeZone: member.timeZone,
      }).catch((error: unknown) => console.error("[study-group] class email failed", error))
    )
  );
  return NextResponse.json({ ok: true, sessionId: created.id, roomId: created.roomId });
}

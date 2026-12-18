import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { groupMembership, MAX_GROUP_MEMBERS } from "@/lib/study-groups";

/** Start the group's study session, or get the one already running. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can start a study session" }, { status: 403 });
  }
  const userId = session.user.id;
  const { id } = await params;
  const access = await groupMembership(id, userId);
  if (!access || !access.isMember) {
    return NextResponse.json({ error: "Join this group with its code first" }, { status: 403 });
  }

  const running = () =>
    prisma.tutoringSession.findFirst({
      where: { studyGroupId: id, peerHosted: true, status: { in: ["SCHEDULED", "ACTIVE"] } },
      orderBy: { createdAt: "asc" },
      select: { id: true, roomId: true },
    });

  const existing = await running();
  if (existing) return NextResponse.json({ roomId: existing.roomId, started: false });

  const created = await prisma.tutoringSession.create({
    data: {
      roomId: `study-${randomBytes(12).toString("hex")}`,
      studentId: userId,
      tutorId: userId,
      title: access.group.name,
      subject: access.group.subject || "Study group",
      scheduledAt: new Date(),
      status: "SCHEDULED",
      shareable: false,
      seatLimit: MAX_GROUP_MEMBERS,
      studyGroupId: id,
      peerHosted: true,
    },
    select: { id: true, roomId: true },
  });
  // Two members may press Start together: everyone uses the older room.
  const first = await running();
  if (first && first.id !== created.id) {
    await prisma.tutoringSession.delete({ where: { id: created.id } });
    return NextResponse.json({ roomId: first.roomId, started: false });
  }
  return NextResponse.json({ roomId: created.roomId, started: true }, { status: 201 });
}

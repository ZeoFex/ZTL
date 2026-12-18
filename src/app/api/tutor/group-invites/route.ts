import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "TUTOR") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const invites = await prisma.studyGroupTutorInvite.findMany({
    where: { tutorId: session.user.id, status: { not: "CANCELLED" } },
    orderBy: [{ status: "desc" }, { scheduledAt: "asc" }],
    take: 50,
    include: {
      invitedBy: { select: { name: true } },
      group: { select: { name: true, _count: { select: { members: true } } } },
    },
  });
  return NextResponse.json({
    invites: invites.map((invite) => ({
      id: invite.id,
      groupName: invite.group.name,
      memberCount: invite.group._count.members,
      invitedBy: invite.invitedBy.name ?? "A student",
      subject: invite.subject,
      message: invite.message,
      scheduledAt: invite.scheduledAt.toISOString(),
      durationMinutes: invite.durationMinutes,
      status: invite.status,
      sessionId: invite.tutoringSessionId,
    })),
  });
}

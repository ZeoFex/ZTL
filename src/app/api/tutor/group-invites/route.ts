import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { paymentsEnabled } from "@/lib/payments/paystack";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "TUTOR") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const profile = await prisma.tutorProfile.findUnique({
    where: { userId: session.user.id },
    select: { hourlyRate: true },
  });
  const invites = await prisma.studyGroupTutorInvite.findMany({
    where: { tutorId: session.user.id, status: { not: "CANCELLED" } },
    orderBy: [{ status: "desc" }, { scheduledAt: "asc" }],
    take: 50,
    include: {
      invitedBy: { select: { name: true } },
      group: { select: { name: true, _count: { select: { members: true } } } },
    },
  });
  const sessionIds = invites.map((invite) => invite.tutoringSessionId).filter((id): id is string => Boolean(id));
  const paidCounts = new Map(
    (
      await prisma.tutoringSession.findMany({
        where: { id: { in: sessionIds } },
        select: { id: true, status: true, _count: { select: { participants: true } } },
      })
    ).map((row) => [row.id, row._count.participants])
  );
  const hourlyRate = profile?.hourlyRate ?? 0;
  return NextResponse.json({
    paymentsOn: paymentsEnabled(),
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
      /** Suggested price: the tutor's hourly rate for the class length. */
      suggestedPriceGhs: hourlyRate > 0 ? Math.round((hourlyRate * invite.durationMinutes * 100) / 60) / 100 : 0,
      counterPrice: invite.counterPrice,
      counterNote: invite.counterNote,
      priceTotal: invite.priceTotal,
      shareAmount: invite.shareAmount,
      shareCount: invite.shareCount,
      paidCount: invite.tutoringSessionId ? (paidCounts.get(invite.tutoringSessionId) ?? 0) : 0,
    })),
  });
}

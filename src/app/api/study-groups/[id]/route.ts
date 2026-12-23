import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { priceGroupShare } from "@/lib/payments/fees";
import { paymentsEnabled } from "@/lib/payments/paystack";
import { prisma } from "@/lib/prisma";
import { generateGroupCode, groupMembership } from "@/lib/study-groups";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;
  const { id } = await params;
  const access = await groupMembership(id, userId);
  if (!access) return NextResponse.json({ error: "Group not found" }, { status: 404 });
  if (!access.isMember) return NextResponse.json({ error: "Join this group with its code first" }, { status: 403 });

  const group = await prisma.studyGroup.findUnique({
    where: { id },
    include: {
      members: {
        orderBy: { joinedAt: "asc" },
        include: { user: { select: { id: true, name: true, image: true } } },
      },
      invites: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          tutor: { select: { name: true } },
          invitedBy: { select: { name: true } },
        },
      },
      sessions: {
        where: { status: { in: ["SCHEDULED", "ACTIVE"] } },
        orderBy: { scheduledAt: "asc" },
        include: {
          tutor: { select: { name: true } },
          participants: { select: { studentId: true } },
        },
      },
    },
  });
  if (!group) return NextResponse.json({ error: "Group not found" }, { status: 404 });

  const sessionsById = new Map(group.sessions.map((row) => [row.id, row]));

  const live = group.sessions.find((row) => row.peerHosted) ?? null;
  return NextResponse.json({
    id: group.id,
    name: group.name,
    subject: group.subject,
    description: group.description,
    code: group.code,
    isOwner: access.isOwner,
    members: group.members.map((member) => ({
      id: member.user.id,
      name: member.user.name ?? "Student",
      image: member.user.image,
      isOwner: member.user.id === group.ownerId,
      isMe: member.user.id === userId,
    })),
    liveSession: live ? { roomId: live.roomId, hostName: live.tutor.name ?? "A member" } : null,
    tutorClasses: group.sessions
      .filter((row) => !row.peerHosted)
      .map((row) => ({
        roomId: row.roomId,
        subject: row.subject ?? row.title ?? "Class",
        tutorName: row.tutor.name ?? "Tutor",
        scheduledAt: row.scheduledAt.toISOString(),
        live: row.status === "ACTIVE",
        paid: row.paidGroup,
        joined: !row.paidGroup || row.participants.some((item) => item.studentId === userId),
      })),
    invites: group.invites.map((invite) => ({
      id: invite.id,
      tutorName: invite.tutor.name ?? "Tutor",
      invitedBy: invite.invitedBy.name ?? "A member",
      subject: invite.subject,
      scheduledAt: invite.scheduledAt.toISOString(),
      durationMinutes: invite.durationMinutes,
      status: invite.status,
      canCancel: invite.status === "PENDING" && (invite.invitedById === userId || access.isOwner),
      ...inviteMoney(invite, invite.tutoringSessionId ? sessionsById.get(invite.tutoringSessionId) : undefined, userId),
    })),
  });
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("new-code") }),
  z.object({
    action: z.literal("edit"),
    name: z.string().trim().min(3).max(60),
    subject: z.string().trim().max(60).optional().nullable(),
    description: z.string().trim().max(500).optional().nullable(),
  }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const access = await groupMembership(id, session.user.id);
  if (!access) return NextResponse.json({ error: "Group not found" }, { status: 404 });
  if (!access.isOwner) return NextResponse.json({ error: "Only the group's creator can change it" }, { status: 403 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  if (parsed.data.action === "new-code") {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const updated = await prisma.studyGroup.update({
          where: { id },
          data: { code: generateGroupCode() },
          select: { code: true },
        });
        return NextResponse.json({ code: updated.code });
      } catch (error) {
        if ((error as { code?: string }).code !== "P2002") throw error;
      }
    }
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
  await prisma.studyGroup.update({
    where: { id },
    data: {
      name: parsed.data.name,
      subject: parsed.data.subject || null,
      description: parsed.data.description || null,
    },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const access = await groupMembership(id, session.user.id);
  if (!access) return NextResponse.json({ error: "Group not found" }, { status: 404 });
  if (!access.isOwner) return NextResponse.json({ error: "Only the group's creator can delete it" }, { status: 403 });
  await prisma.studyGroupTutorInvite.updateMany({
    where: { groupId: id, status: "PENDING" },
    data: { status: "CANCELLED", respondedAt: new Date() },
  });
  await prisma.studyGroup.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}


/** Price, my share and who has paid, for a class the tutor charges for. */
function inviteMoney(
  invite: {
    status: string;
    priceTotal: number | null;
    shareAmount: number | null;
    shareCount: number | null;
    counterPrice: number | null;
  },
  classSession: { participants: { studentId: string }[]; status: string } | undefined,
  userId: string
) {
  const priced = invite.status === "ACCEPTED" && Boolean(invite.shareAmount) && Boolean(classSession);
  const paidCount = priced ? classSession!.participants.length : 0;
  const iPaid = priced ? classSession!.participants.some((row) => row.studentId === userId) : false;
  return {
    priceTotal: priced ? invite.priceTotal : null,
    shareTotal: priced ? priceGroupShare(invite.shareAmount!).totalAmount : null,
    shareCount: priced ? invite.shareCount : null,
    paidCount,
    iPaid,
    canPay: priced && !iPaid && paymentsEnabled(),
    canCounter: priced && paidCount === 0,
    counterPrice: invite.status === "PENDING" ? invite.counterPrice : null,
  };
}

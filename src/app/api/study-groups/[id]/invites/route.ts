import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { auth } from "@/auth";
import { sendGroupInviteToTutor } from "@/lib/email/study-group";
import { prisma } from "@/lib/prisma";
import { groupMembership, inviteTutorSchema } from "@/lib/study-groups";

/** A member invites a tutor to teach the group. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can invite a tutor" }, { status: 403 });
  }
  const userId = session.user.id;
  const { id } = await params;
  const access = await groupMembership(id, userId);
  if (!access || !access.isMember) {
    return NextResponse.json({ error: "Join this group with its code first" }, { status: 403 });
  }
  try {
    const data = inviteTutorSchema.parse(await request.json());
    const scheduledAt = new Date(data.scheduledAt);
    if (scheduledAt.getTime() < Date.now() - 5 * 60 * 1000) {
      return NextResponse.json({ error: "Choose a time from now on" }, { status: 400 });
    }
    const tutor = await prisma.user.findFirst({
      where: { id: data.tutorId, role: "TUTOR", tutorProfile: { verified: true } },
      select: { id: true, name: true, email: true, timeZone: true },
    });
    if (!tutor) return NextResponse.json({ error: "Choose a verified tutor" }, { status: 400 });
    const pending = await prisma.studyGroupTutorInvite.findFirst({
      where: { groupId: id, tutorId: tutor.id, status: "PENDING" },
      select: { id: true },
    });
    if (pending) {
      return NextResponse.json({ error: "This tutor already has an invite from your group" }, { status: 409 });
    }
    const [inviter, memberCount] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
      prisma.studyGroupMember.count({ where: { groupId: id } }),
    ]);
    const invite = await prisma.studyGroupTutorInvite.create({
      data: {
        groupId: id,
        tutorId: tutor.id,
        invitedById: userId,
        subject: data.subject,
        message: data.message || null,
        scheduledAt,
        durationMinutes: data.durationMinutes,
      },
    });
    await sendGroupInviteToTutor({
      to: tutor.email,
      tutorName: tutor.name ?? "there",
      groupName: access.group.name,
      memberCount,
      invitedBy: inviter?.name ?? "A student",
      subject: data.subject,
      scheduledAt,
      durationMinutes: data.durationMinutes,
      message: data.message,
      timeZone: tutor.timeZone,
    }).catch((error: unknown) => console.error("[study-group] invite email failed", error));
    return NextResponse.json({ id: invite.id }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid invite" }, { status: 400 });
    }
    throw error;
  }
}

const cancelSchema = z.object({ inviteId: z.string().min(1) });

/** Cancel a pending invite (whoever sent it, or the group's creator). */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const parsed = cancelSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const access = await groupMembership(id, session.user.id);
  if (!access || !access.isMember) return NextResponse.json({ error: "Group not found" }, { status: 404 });
  const invite = await prisma.studyGroupTutorInvite.findFirst({
    where: { id: parsed.data.inviteId, groupId: id },
    select: { invitedById: true, status: true },
  });
  if (!invite) return NextResponse.json({ error: "Invite not found" }, { status: 404 });
  if (invite.invitedById !== session.user.id && !access.isOwner) {
    return NextResponse.json({ error: "Only whoever sent it, or the group's creator, can cancel it" }, { status: 403 });
  }
  if (invite.status !== "PENDING") {
    return NextResponse.json({ error: "The tutor already answered this invite" }, { status: 409 });
  }
  await prisma.studyGroupTutorInvite.update({
    where: { id: parsed.data.inviteId },
    data: { status: "CANCELLED", respondedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}

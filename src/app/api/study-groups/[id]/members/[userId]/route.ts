import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { groupMembership } from "@/lib/study-groups";

/** Leave a group (yourself) or, as its creator, remove a member. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id, userId: target } = await params;
  const me = session.user.id;
  const access = await groupMembership(id, me);
  if (!access || !access.isMember) return NextResponse.json({ error: "Group not found" }, { status: 404 });
  if (target !== me && !access.isOwner) {
    return NextResponse.json({ error: "Only the group's creator can remove members" }, { status: 403 });
  }
  if (target === access.group.ownerId) {
    return NextResponse.json(
      { error: "The creator can't leave their own group. Delete the group instead." },
      { status: 400 }
    );
  }
  await prisma.studyGroupMember.deleteMany({ where: { groupId: id, userId: target } });
  return NextResponse.json({ ok: true });
}

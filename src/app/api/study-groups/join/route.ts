import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MAX_GROUP_MEMBERS, normalizeGroupCode } from "@/lib/study-groups";

const schema = z.object({ code: z.string().min(1).max(40) });

// Guess protection: a student gets a few wrong codes per 15 minutes per server.
const attempts = new Map<string, { count: number; resetAt: number }>();
function tooManyTries(userId: string) {
  const now = Date.now();
  const entry = attempts.get(userId);
  if (!entry || entry.resetAt < now) {
    attempts.set(userId, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 10;
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can join study groups" }, { status: 403 });
  }
  const userId = session.user.id;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  const code = parsed.success ? normalizeGroupCode(parsed.data.code) : null;
  if (!code) {
    return NextResponse.json({ error: "Group codes look like ABCD-2345" }, { status: 400 });
  }
  if (tooManyTries(userId)) {
    return NextResponse.json({ error: "Too many tries. Wait a few minutes." }, { status: 429 });
  }
  const group = await prisma.studyGroup.findUnique({
    where: { code },
    select: { id: true, name: true, _count: { select: { members: true } } },
  });
  if (!group) {
    return NextResponse.json({ error: "No group has that code. Check it with the group." }, { status: 404 });
  }
  const already = await prisma.studyGroupMember.findUnique({
    where: { groupId_userId: { groupId: group.id, userId } },
    select: { id: true },
  });
  if (already) return NextResponse.json({ id: group.id, name: group.name, already: true });
  if (group._count.members >= MAX_GROUP_MEMBERS) {
    return NextResponse.json({ error: `This group is full (${MAX_GROUP_MEMBERS} members)` }, { status: 409 });
  }
  attempts.delete(userId);
  await prisma.studyGroupMember.create({ data: { groupId: group.id, userId } });
  return NextResponse.json({ id: group.id, name: group.name }, { status: 201 });
}

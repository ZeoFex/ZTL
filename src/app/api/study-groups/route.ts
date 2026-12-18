import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { createGroupSchema, createGroupWithFreshCode } from "@/lib/study-groups";

export const dynamic = "force-dynamic";

/** The student's groups: the one they own and the ones they joined. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students use study groups" }, { status: 403 });
  }
  const userId = session.user.id;
  const groups = await prisma.studyGroup.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { members: true } },
      sessions: {
        where: { peerHosted: true, status: { in: ["SCHEDULED", "ACTIVE"] } },
        select: { id: true },
        take: 1,
      },
    },
  });
  return NextResponse.json({
    ownsGroup: groups.some((group) => group.ownerId === userId),
    groups: groups.map((group) => ({
      id: group.id,
      name: group.name,
      subject: group.subject,
      memberCount: group._count.members,
      isOwner: group.ownerId === userId,
      liveNow: group.sessions.length > 0,
    })),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students can create study groups" }, { status: 403 });
  }
  try {
    const data = createGroupSchema.parse(await request.json());
    const existing = await prisma.studyGroup.findUnique({
      where: { ownerId: session.user.id },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "You already created a group. You can still join other groups with their code." },
        { status: 409 }
      );
    }
    const group = await createGroupWithFreshCode({ ownerId: session.user.id, ...data });
    return NextResponse.json({ id: group.id, code: group.code }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid group" }, { status: 400 });
    }
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "You already created a group" }, { status: 409 });
    }
    throw error;
  }
}

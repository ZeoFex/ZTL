import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireHost } from "@/lib/host/auth";
import { createCourseSchema, createCourseWithFreshCode } from "@/lib/host/courses";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const now = new Date();
  const courses = await prisma.course.findMany({
    where: { hostId: host.userId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { members: true } },
      sessions: {
        where: { status: { in: ["SCHEDULED", "ACTIVE"] }, scheduledAt: { gte: new Date(now.getTime() - 3 * 60 * 60 * 1000) } },
        orderBy: { scheduledAt: "asc" },
        take: 1,
        select: { id: true, title: true, scheduledAt: true, status: true, roomId: true },
      },
    },
  });
  return NextResponse.json({
    courses: courses.map((course) => ({
      id: course.id,
      courseCode: course.courseCode,
      title: course.title,
      joinCode: course.joinCode,
      members: course._count.members,
      nextClass: course.sessions[0]
        ? { ...course.sessions[0], scheduledAt: course.sessions[0].scheduledAt.toISOString() }
        : null,
    })),
  });
}

export async function POST(request: Request) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  try {
    const data = createCourseSchema.parse(await request.json());
    const course = await createCourseWithFreshCode(host.userId, data);
    return NextResponse.json({ id: course.id, joinCode: course.joinCode }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the form" }, { status: 400 });
    }
    console.error("Create course:", error);
    return NextResponse.json({ error: "Could not create the course" }, { status: 500 });
  }
}

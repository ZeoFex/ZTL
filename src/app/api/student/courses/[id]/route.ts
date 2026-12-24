import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Sign in with a student account" }, { status: 403 });
  }
  const { id } = await context.params;
  const member = await prisma.courseMember.findUnique({
    where: { courseId_userId: { courseId: id, userId: session.user.id } },
    select: { id: true },
  });
  if (!member) return NextResponse.json({ error: "You are not in this course" }, { status: 404 });
  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      host: { select: { name: true, image: true, hostProfile: { select: { schoolName: true, department: true } } } },
      announcements: { orderBy: { createdAt: "desc" }, take: 30 },
      sessions: {
        where: { status: { not: "CANCELLED" } },
        orderBy: { scheduledAt: "asc" },
        include: { recordings: { select: { id: true, title: true }, orderBy: { createdAt: "asc" } } },
      },
    },
  });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
  return NextResponse.json({
    course: {
      id: course.id,
      courseCode: course.courseCode,
      title: course.title,
      description: course.description,
      hostName: course.host.name ?? "Lecturer",
      hostImage: course.host.image,
      schoolName: course.host.hostProfile?.schoolName ?? null,
      department: course.host.hostProfile?.department ?? null,
    },
    announcements: course.announcements.map((a) => ({ id: a.id, body: a.body, createdAt: a.createdAt.toISOString() })),
    classes: course.sessions.map((s) => ({
      id: s.id,
      roomId: s.roomId,
      title: s.title,
      status: s.status,
      scheduledAt: s.scheduledAt.toISOString(),
      durationMinutes: s.durationMinutes,
      recordings: s.recordings,
    })),
  });
}

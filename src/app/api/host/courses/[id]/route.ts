import { NextResponse } from "next/server";
import { requireHost } from "@/lib/host/auth";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const { id } = await context.params;
  const course = await prisma.course.findFirst({
    where: { id, hostId: host.userId },
    include: {
      members: {
        orderBy: { joinedAt: "asc" },
        include: { user: { select: { id: true, name: true, email: true, image: true } } },
      },
      announcements: { orderBy: { createdAt: "desc" }, take: 30 },
      sessions: {
        where: { status: { not: "CANCELLED" } },
        orderBy: { scheduledAt: "asc" },
        include: {
          _count: { select: { attendance: true } },
          recordings: { select: { id: true, title: true, createdAt: true }, orderBy: { createdAt: "asc" } },
        },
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
      joinCode: course.joinCode,
    },
    members: course.members.map((m) => ({
      id: m.user.id,
      name: m.user.name ?? "Student",
      email: m.user.email,
      image: m.user.image,
      joinedAt: m.joinedAt.toISOString(),
    })),
    announcements: course.announcements.map((a) => ({ id: a.id, body: a.body, createdAt: a.createdAt.toISOString() })),
    classes: course.sessions.map((s) => ({
      id: s.id,
      roomId: s.roomId,
      title: s.title,
      status: s.status,
      scheduledAt: s.scheduledAt.toISOString(),
      durationMinutes: s.durationMinutes,
      attended: s._count.attendance,
      recordings: s.recordings.map((r) => ({ id: r.id, title: r.title, createdAt: r.createdAt.toISOString() })),
    })),
  });
}

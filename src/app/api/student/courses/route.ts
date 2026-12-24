import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { addCourseMember, normalizeCourseCode } from "@/lib/host/courses";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Sign in with a student account" }, { status: 403 });
  }
  const now = new Date();
  const rows = await prisma.courseMember.findMany({
    where: { userId: session.user.id },
    orderBy: { joinedAt: "desc" },
    include: {
      course: {
        include: {
          host: { select: { name: true, hostProfile: { select: { schoolName: true, department: true } } } },
          sessions: {
            where: { status: { in: ["SCHEDULED", "ACTIVE"] }, scheduledAt: { gte: new Date(now.getTime() - 3 * 60 * 60 * 1000) } },
            orderBy: { scheduledAt: "asc" },
            take: 1,
            select: { id: true, title: true, scheduledAt: true, status: true, roomId: true },
          },
        },
      },
    },
  });
  return NextResponse.json({
    courses: rows.map(({ course }) => ({
      id: course.id,
      courseCode: course.courseCode,
      title: course.title,
      hostName: course.host.name ?? "Lecturer",
      schoolName: course.host.hostProfile?.schoolName ?? null,
      nextClass: course.sessions[0]
        ? { ...course.sessions[0], scheduledAt: course.sessions[0].scheduledAt.toISOString() }
        : null,
    })),
  });
}

/** Join a course with the code the lecturer shared. */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Sign in with a student account to join a course" }, { status: 403 });
  }
  const body = (await request.json().catch(() => ({}))) as { code?: string };
  const code = normalizeCourseCode(String(body.code ?? ""));
  if (!code) return NextResponse.json({ error: "Enter the 8-character course code" }, { status: 400 });
  const course = await prisma.course.findUnique({ where: { joinCode: code }, select: { id: true, title: true } });
  if (!course) return NextResponse.json({ error: "No course has that code. Check it with your lecturer." }, { status: 404 });
  await addCourseMember(course.id, session.user.id);
  return NextResponse.json({ id: course.id, title: course.title });
}

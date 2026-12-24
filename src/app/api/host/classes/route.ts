import { NextResponse } from "next/server";
import { requireHost } from "@/lib/host/auth";
import { prisma } from "@/lib/prisma";

/** The Host's classes from earlier today onward, across all courses. */
export async function GET() {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const since = new Date(Date.now() - 12 * 60 * 60 * 1000);
  const sessions = await prisma.tutoringSession.findMany({
    where: { tutorId: host.userId, courseId: { not: null }, status: { in: ["SCHEDULED", "ACTIVE"] }, scheduledAt: { gte: since } },
    orderBy: { scheduledAt: "asc" },
    take: 50,
    include: { course: { select: { id: true, title: true, courseCode: true } } },
  });
  return NextResponse.json({
    classes: sessions.map((s) => ({
      id: s.id,
      roomId: s.roomId,
      title: s.title,
      status: s.status,
      scheduledAt: s.scheduledAt.toISOString(),
      durationMinutes: s.durationMinutes,
      course: s.course,
    })),
  });
}

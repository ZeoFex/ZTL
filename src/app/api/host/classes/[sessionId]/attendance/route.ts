import { NextResponse } from "next/server";
import { requireHost } from "@/lib/host/auth";
import { attendanceCsv } from "@/lib/host/courses";
import { prisma } from "@/lib/prisma";

/** Attendance list for one class, as a CSV file that opens in Excel. */
export async function GET(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const { sessionId } = await context.params;
  const session = await prisma.tutoringSession.findFirst({
    where: { id: sessionId, tutorId: host.userId },
    select: { id: true, title: true, scheduledAt: true, course: { select: { courseCode: true, title: true } } },
  });
  if (!session) return NextResponse.json({ error: "Class not found" }, { status: 404 });
  const rows = await prisma.sessionAttendance.findMany({
    where: { tutoringSessionId: session.id, OR: [{ userId: null }, { userId: { not: host.userId } }] },
    orderBy: { joinedAt: "asc" },
    include: { user: { select: { email: true } } },
  });
  const csv = attendanceCsv(
    rows
      .filter((row) => row.role !== "tutor")
      .map((row) => ({
        displayName: row.displayName,
        email: row.user?.email ?? null,
        joinedAt: row.joinedAt,
        lastSeenAt: row.lastSeenAt,
        guest: !row.userId,
      }))
  );
  const label = (session.course?.courseCode ?? session.title ?? "class").replace(/[^A-Za-z0-9]+/g, "-");
  const day = session.scheduledAt.toISOString().slice(0, 10);
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${label}-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

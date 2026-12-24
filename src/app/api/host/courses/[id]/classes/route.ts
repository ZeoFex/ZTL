import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getAppBaseUrlFromRequest } from "@/lib/app-url";
import { requireHost } from "@/lib/host/auth";
import { createClassSchema, createCourseClasses, weeklyDates } from "@/lib/host/courses";
import { prisma } from "@/lib/prisma";
import { PAST_SCHEDULE_MESSAGE, scheduledTimeHasPassed } from "@/lib/session-expiry";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const host = await requireHost();
  if (!host) return NextResponse.json({ error: "Only Host accounts can do this" }, { status: 403 });
  const { id } = await context.params;
  const course = await prisma.course.findFirst({
    where: { id, hostId: host.userId },
    select: { id: true, title: true, courseCode: true },
  });
  if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });

  try {
    const data = createClassSchema.parse(await request.json());
    const first = data.startNow ? new Date() : data.scheduledAt ? new Date(data.scheduledAt) : null;
    if (!first || Number.isNaN(first.getTime())) {
      return NextResponse.json({ error: "Choose a date and time" }, { status: 400 });
    }
    if (!data.startNow && scheduledTimeHasPassed(first)) {
      return NextResponse.json({ error: PAST_SCHEDULE_MESSAGE }, { status: 400 });
    }
    const starts = data.startNow ? [first] : weeklyDates(first, data.weeks);
    const created = await createCourseClasses({
      hostId: host.userId,
      courseId: course.id,
      title: data.title,
      starts,
      durationMinutes: data.durationMinutes,
      subject: course.courseCode ?? course.title,
    });
    const base = getAppBaseUrlFromRequest(request);
    return NextResponse.json({
      classes: created.map((c) => ({
        id: c.id,
        roomId: c.roomId,
        scheduledAt: c.scheduledAt.toISOString(),
        joinUrl: `${base}/join/${c.roomId}`,
      })),
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the form" }, { status: 400 });
    }
    console.error("Create course class:", error);
    return NextResponse.json({ error: "Could not create the class" }, { status: 500 });
  }
}

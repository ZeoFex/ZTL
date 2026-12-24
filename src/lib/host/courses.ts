import { randomBytes } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateGroupCode, normalizeGroupCode } from "@/lib/study-groups";

/** Lecture rooms can be large. LiveKit rooms still cap what one class can hold. */
export const HOST_SEAT_LIMIT = 300;
export const MAX_REPEAT_WEEKS = 16;
export const HOST_CLASS_LENGTHS = [30, 45, 60, 90, 120, 150, 180] as const;

export const normalizeCourseCode = normalizeGroupCode;

export const createCourseSchema = z.object({
  courseCode: z.string().trim().max(20).optional().nullable(),
  title: z.string().trim().min(3, "Give the course a name").max(100),
  description: z.string().trim().max(1000).optional().nullable(),
});

export const createClassSchema = z.object({
  title: z.string().trim().min(2, "Give the class a title").max(120),
  startNow: z.boolean().optional(),
  scheduledAt: z.string().datetime().optional(),
  durationMinutes: z.number().int().refine((n) => (HOST_CLASS_LENGTHS as readonly number[]).includes(n), {
    message: "Pick a class length",
  }),
  /** 1 = a single class. More = the same time every week. */
  weeks: z.number().int().min(1).max(MAX_REPEAT_WEEKS).default(1),
});

/** The same time every week, starting at `first`. */
export function weeklyDates(first: Date, weeks: number) {
  const count = Math.max(1, Math.min(MAX_REPEAT_WEEKS, Math.floor(weeks)));
  return Array.from({ length: count }, (_, index) => new Date(first.getTime() + index * 7 * 24 * 60 * 60 * 1000));
}

function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function attendanceCsv(
  rows: { displayName: string; email: string | null; joinedAt: Date; lastSeenAt: Date; guest: boolean }[],
  timeZone = "Africa/Accra"
) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  });
  const lines = [["Name", "Email", "Signed in", "Joined", "Last seen", "Minutes in class"].join(",")];
  for (const row of rows) {
    const minutes = Math.max(0, Math.round((row.lastSeenAt.getTime() - row.joinedAt.getTime()) / 60000));
    lines.push(
      [
        csvCell(row.displayName),
        csvCell(row.email ?? ""),
        row.guest ? "No" : "Yes",
        csvCell(fmt.format(row.joinedAt)),
        csvCell(fmt.format(row.lastSeenAt)),
        String(minutes),
      ].join(",")
    );
  }
  return `${lines.join("\n")}\n`;
}

export async function createCourseWithFreshCode(hostId: string, data: z.infer<typeof createCourseSchema>) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await prisma.course.create({
        data: {
          hostId,
          courseCode: data.courseCode?.trim() ? data.courseCode.trim().toUpperCase() : null,
          title: data.title.trim(),
          description: data.description?.trim() || null,
          joinCode: generateGroupCode(),
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code !== "P2002") throw error;
    }
  }
  throw new Error("Could not make a join code. Try again.");
}

/** Members are added to every class of the course, so the class, its recording and
 * homework show up for them like any class they were invited to. */
export async function addCourseMember(courseId: string, userId: string) {
  await prisma.courseMember.upsert({
    where: { courseId_userId: { courseId, userId } },
    create: { courseId, userId },
    update: {},
  });
  const sessions = await prisma.tutoringSession.findMany({
    where: { courseId, status: { not: "CANCELLED" } },
    select: { id: true },
  });
  if (sessions.length > 0) {
    await prisma.sessionParticipant.createMany({
      data: sessions.map((session) => ({ tutoringSessionId: session.id, studentId: userId })),
      skipDuplicates: true,
    });
  }
}

export async function createCourseClasses(input: {
  hostId: string;
  courseId: string;
  title: string;
  starts: Date[];
  durationMinutes: number;
  subject: string;
}) {
  const members = await prisma.courseMember.findMany({
    where: { courseId: input.courseId },
    select: { userId: true },
  });
  const created = [];
  for (const [index, scheduledAt] of input.starts.entries()) {
    const title = input.starts.length > 1 ? `${input.title} (${index + 1} of ${input.starts.length})` : input.title;
    const session = await prisma.tutoringSession.create({
      data: {
        roomId: `session-${randomBytes(12).toString("hex")}`,
        studentId: input.hostId,
        tutorId: input.hostId,
        courseId: input.courseId,
        title,
        subject: input.subject,
        shareable: true,
        seatLimit: HOST_SEAT_LIMIT,
        durationMinutes: input.durationMinutes,
        scheduledAt,
        status: "SCHEDULED",
        ...(members.length > 0
          ? { participants: { create: members.map((member) => ({ studentId: member.userId })) } }
          : {}),
      },
      select: { id: true, roomId: true, scheduledAt: true },
    });
    created.push(session);
  }
  return created;
}

export async function hostOwnsCourse(hostId: string, courseId: string) {
  const course = await prisma.course.findFirst({ where: { id: courseId, hostId }, select: { id: true } });
  return Boolean(course);
}

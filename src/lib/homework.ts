import { z } from "zod";
import { sessionStudentIds } from "@/lib/lesson-report";
import { prisma } from "@/lib/prisma";
import { MAX_PHOTOS } from "@/lib/waec-marking";

const photoSchema = z.object({
  url: z.string().min(1).max(600),
  name: z.string().max(200).optional().nullable(),
});

export const homeworkSchema = z.object({
  title: z.string().trim().min(2, "Give the homework a title").max(120),
  instructions: z.string().trim().min(2, "Say what the student should do").max(4000),
  dueAt: z.string().datetime(),
  attachmentUrl: z.string().max(600).optional().nullable(),
  attachmentName: z.string().max(200).optional().nullable(),
});

export const submissionSchema = z
  .object({
    text: z.string().trim().max(8000).optional().nullable(),
    fileUrl: z.string().max(600).optional().nullable(),
    fileName: z.string().max(200).optional().nullable(),
    photos: z
      .array(photoSchema)
      .max(MAX_PHOTOS, `Up to ${MAX_PHOTOS} photos`)
      .optional()
      .nullable(),
  })
  .refine((value) => Boolean(value.text?.trim() || value.fileUrl || value.photos?.length), {
    message: "Write an answer, add photos of your work or attach a file",
  });

export const markSchema = z.object({
  grade: z.string().trim().max(40).optional().nullable(),
  feedback: z.string().trim().max(4000).optional().nullable(),
  /** Marks lost per reason, e.g. { spelling: 2 }. Unknown reasons are dropped. */
  losses: z.record(z.string(), z.number().int().min(0).max(50)).optional().nullable(),
  /** WAEC essay split, or null to clear it. */
  essay: z
    .object({
      content: z.number().min(0).max(10),
      organisation: z.number().min(0).max(10),
      expression: z.number().min(0).max(20),
      mechanical: z.number().min(0).max(10),
    })
    .optional()
    .nullable(),
  /** The tutor's marked-up copies of the student's photos. */
  markedPhotos: z
    .array(z.object({ index: z.number().int().min(0).max(MAX_PHOTOS - 1), url: z.string().min(1).max(600) }))
    .max(MAX_PHOTOS)
    .optional()
    .nullable(),
});

/** Only files this person uploaded through the homework upload are accepted. */
export function ownHomeworkFile(url: string | null | undefined, userId: string) {
  if (!url) return true;
  if (!url.includes(`homework/${userId}/`)) return false;
  return url.startsWith("/uploads/homework/") || url.startsWith("https://res.cloudinary.com/");
}

export type HomeworkStatus = "todo" | "late" | "submitted" | "marked";

export function homeworkStatus(
  dueAt: Date,
  submission: { markedAt: Date | null } | null,
  now = new Date()
): HomeworkStatus {
  if (submission?.markedAt) return "marked";
  if (submission) return "submitted";
  return dueAt.getTime() < now.getTime() ? "late" : "todo";
}

export async function loadSessionForHomework(sessionId: string) {
  return prisma.tutoringSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      title: true,
      subject: true,
      status: true,
      tutorId: true,
      studentId: true,
      participants: { select: { studentId: true } },
      tutor: { select: { name: true } },
    },
  });
}

export async function homeworkStudents(session: {
  studentId: string;
  tutorId: string;
  participants: Array<{ studentId: string }>;
}) {
  const ids = sessionStudentIds(session);
  if (ids.length === 0) return [];
  return prisma.user.findMany({
    where: { id: { in: ids }, role: "STUDENT" },
    select: { id: true, name: true, email: true, timeZone: true },
    orderBy: { name: "asc" },
  });
}

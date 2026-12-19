import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { Prisma } from "@/generated/prisma";
import { loadSessionForHomework, ownHomeworkFile, submissionSchema } from "@/lib/homework";
import { sessionStudentIds } from "@/lib/lesson-report";
import { prisma } from "@/lib/prisma";

/** A student hands in (or updates) their answer, until the tutor marks it. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id || authSession.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Only students hand in homework" }, { status: 403 });
  }
  const userId = authSession.user.id;
  const { id } = await params;
  const homework = await prisma.homework.findUnique({
    where: { id },
    select: { id: true, tutoringSessionId: true },
  });
  if (!homework) return NextResponse.json({ error: "Homework not found" }, { status: 404 });
  const session = await loadSessionForHomework(homework.tutoringSessionId);
  if (!session || !sessionStudentIds(session).includes(userId)) {
    return NextResponse.json({ error: "This homework is not for you" }, { status: 403 });
  }

  try {
    const data = submissionSchema.parse(await request.json());
    const photos = (data.photos ?? []).map((photo, index) => ({
      url: photo.url,
      name: photo.name?.trim() || `Page ${index + 1}`,
    }));
    if (!ownHomeworkFile(data.fileUrl, userId) || photos.some((photo) => !ownHomeworkFile(photo.url, userId))) {
      return NextResponse.json({ error: "Upload the file again" }, { status: 400 });
    }
    const existing = await prisma.homeworkSubmission.findUnique({
      where: { homeworkId_studentId: { homeworkId: id, studentId: userId } },
      select: { markedAt: true },
    });
    if (existing?.markedAt) {
      return NextResponse.json({ error: "Your tutor already marked this" }, { status: 409 });
    }
    const fields = {
      text: data.text?.trim() || null,
      fileUrl: data.fileUrl || null,
      fileName: data.fileUrl ? data.fileName || "Answer" : null,
      photos: photos.length > 0 ? photos : Prisma.DbNull,
      submittedAt: new Date(),
    };
    await prisma.homeworkSubmission.upsert({
      where: { homeworkId_studentId: { homeworkId: id, studentId: userId } },
      create: { homeworkId: id, studentId: userId, ...fields },
      update: fields,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid answer" }, { status: 400 });
    }
    throw error;
  }
}

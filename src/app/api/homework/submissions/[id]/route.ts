import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { Prisma } from "@/generated/prisma";
import { markSchema, ownHomeworkFile } from "@/lib/homework";
import {
  cleanEssay,
  cleanLosses,
  cleanMarkedPhotos,
  cleanPhotos,
  ESSAY_TOTAL,
  essayTotal,
} from "@/lib/waec-marking";
import { prisma } from "@/lib/prisma";

/** The tutor marks a student's homework: grade, feedback, where marks were lost, essay split, marked-up photos. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const submission = await prisma.homeworkSubmission.findUnique({
    where: { id },
    select: { photos: true, homework: { select: { tutorId: true } } },
  });
  if (!submission) return NextResponse.json({ error: "Answer not found" }, { status: 404 });
  if (submission.homework.tutorId !== authSession.user.id) {
    return NextResponse.json({ error: "Only the tutor who set it can mark it" }, { status: 403 });
  }
  try {
    const data = markSchema.parse(await request.json());
    const losses = cleanLosses(data.losses);
    const essay = data.essay ? cleanEssay(data.essay) : null;
    if (data.essay && !essay) {
      return NextResponse.json({ error: "Check the essay marks" }, { status: 400 });
    }
    const photoCount = cleanPhotos(submission.photos).length;
    const markedPhotos = cleanMarkedPhotos(data.markedPhotos, photoCount);
    if (markedPhotos.some((photo) => !ownHomeworkFile(photo.url, submission.homework.tutorId))) {
      return NextResponse.json({ error: "Save the marked photo again" }, { status: 400 });
    }
    let grade = data.grade?.trim() || null;
    if (!grade && essay) grade = `${essayTotal(essay)}/${ESSAY_TOTAL}`;
    const feedback = data.feedback?.trim() || null;
    if (!grade && !feedback && Object.keys(losses).length === 0 && markedPhotos.length === 0) {
      return NextResponse.json({ error: "Add a grade, feedback or where marks were lost" }, { status: 400 });
    }
    await prisma.homeworkSubmission.update({
      where: { id },
      data: {
        grade,
        feedback,
        lossReasons: Object.keys(losses).length > 0 ? losses : Prisma.DbNull,
        essayScores: essay ?? Prisma.DbNull,
        markedPhotos: markedPhotos.length > 0 ? markedPhotos : Prisma.DbNull,
        markedAt: new Date(),
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid mark" }, { status: 400 });
    }
    throw error;
  }
}

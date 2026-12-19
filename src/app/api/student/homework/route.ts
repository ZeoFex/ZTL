import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { homeworkStatus } from "@/lib/homework";
import { prisma } from "@/lib/prisma";
import { cleanEssay, cleanLosses, cleanMarkedPhotos, cleanPhotos, tallyLosses } from "@/lib/waec-marking";

export const dynamic = "force-dynamic";

/** Every piece of homework set for this student, newest due date first. */
export async function GET() {
  const authSession = await auth();
  if (!authSession?.user?.id || authSession.user.role !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = authSession.user.id;
  const homework = await prisma.homework.findMany({
    where: {
      tutoringSession: {
        status: { not: "CANCELLED" },
        OR: [{ studentId: userId }, { participants: { some: { studentId: userId } } }],
      },
    },
    orderBy: { dueAt: "desc" },
    take: 200,
    include: {
      tutor: { select: { name: true } },
      tutoringSession: { select: { id: true, subject: true, title: true } },
      submissions: { where: { studentId: userId } },
    },
  });
  const since = Date.now() - 60 * 24 * 60 * 60 * 1000;
  const marksLost = tallyLosses(
    homework
      .map((item) => item.submissions[0])
      .filter((mine) => mine?.markedAt && mine.markedAt.getTime() >= since)
      .map((mine) => mine!.lossReasons)
  ).map((reason) => ({ key: reason.key, label: reason.label, tip: reason.tip, count: reason.count }));
  return NextResponse.json({
    marksLost,
    homework: homework.map((item) => {
      const mine = item.submissions[0] ?? null;
      return {
        id: item.id,
        sessionId: item.tutoringSession.id,
        subject: item.tutoringSession.subject ?? item.tutoringSession.title ?? "Class",
        tutorName: item.tutor.name ?? "Tutor",
        title: item.title,
        instructions: item.instructions,
        dueAt: item.dueAt.toISOString(),
        attachmentUrl: item.attachmentUrl,
        attachmentName: item.attachmentName,
        status: homeworkStatus(item.dueAt, mine),
        submission: mine
          ? {
              text: mine.text,
              fileUrl: mine.fileUrl,
              fileName: mine.fileName,
              photos: cleanPhotos(mine.photos),
              submittedAt: mine.submittedAt.toISOString(),
              grade: mine.grade,
              feedback: mine.feedback,
              losses: cleanLosses(mine.lossReasons),
              essay: cleanEssay(mine.essayScores),
              markedPhotos: cleanMarkedPhotos(mine.markedPhotos, cleanPhotos(mine.photos).length),
              markedAt: mine.markedAt?.toISOString() ?? null,
            }
          : null,
      };
    }),
  });
}

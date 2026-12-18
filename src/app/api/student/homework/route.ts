import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { homeworkStatus } from "@/lib/homework";
import { prisma } from "@/lib/prisma";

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
  return NextResponse.json({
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
              submittedAt: mine.submittedAt.toISOString(),
              grade: mine.grade,
              feedback: mine.feedback,
              markedAt: mine.markedAt?.toISOString() ?? null,
            }
          : null,
      };
    }),
  });
}

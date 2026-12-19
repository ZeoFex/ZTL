import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { auth } from "@/auth";
import { sendHomeworkSetEmail } from "@/lib/email/lesson-report";
import {
  homeworkSchema,
  homeworkStatus,
  homeworkStudents,
  loadSessionForHomework,
  ownHomeworkFile,
} from "@/lib/homework";
import { sessionStudentIds } from "@/lib/lesson-report";
import { prisma } from "@/lib/prisma";
import { cleanEssay, cleanLosses, cleanMarkedPhotos, cleanPhotos } from "@/lib/waec-marking";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { sessionId } = await params;
  const session = await loadSessionForHomework(sessionId);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const userId = authSession.user.id;
  const isTutor = session.tutorId === userId || authSession.user.role === "ADMIN";
  const isStudent = sessionStudentIds(session).includes(userId);
  if (!isTutor && !isStudent) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const homework = await prisma.homework.findMany({
    where: { tutoringSessionId: sessionId },
    orderBy: { createdAt: "desc" },
    include: {
      submissions: isTutor
        ? { include: { student: { select: { name: true } } } }
        : { where: { studentId: userId } },
    },
  });
  const students = isTutor ? await homeworkStudents(session) : [];

  return NextResponse.json({
    canSet: isTutor && session.status !== "CANCELLED",
    students: students.map((student) => ({ id: student.id, name: student.name ?? "Student" })),
    homework: homework.map((item) => {
      const mine = isTutor ? null : (item.submissions[0] ?? null);
      return {
        id: item.id,
        title: item.title,
        instructions: item.instructions,
        dueAt: item.dueAt.toISOString(),
        attachmentUrl: item.attachmentUrl,
        attachmentName: item.attachmentName,
        status: isTutor ? null : homeworkStatus(item.dueAt, mine),
        submissions: item.submissions.map((submission) => ({
          id: submission.id,
          studentId: submission.studentId,
          studentName:
            "student" in submission && submission.student
              ? ((submission.student as { name: string | null }).name ?? "Student")
              : null,
          text: submission.text,
          fileUrl: submission.fileUrl,
          fileName: submission.fileName,
          photos: cleanPhotos(submission.photos),
          submittedAt: submission.submittedAt.toISOString(),
          late: submission.submittedAt.getTime() > item.dueAt.getTime(),
          grade: submission.grade,
          feedback: submission.feedback,
          losses: cleanLosses(submission.lossReasons),
          essay: cleanEssay(submission.essayScores),
          markedPhotos: cleanMarkedPhotos(submission.markedPhotos, cleanPhotos(submission.photos).length),
          markedAt: submission.markedAt?.toISOString() ?? null,
        })),
      };
    }),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const authSession = await auth();
  if (!authSession?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { sessionId } = await params;
  const session = await loadSessionForHomework(sessionId);
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (session.tutorId !== authSession.user.id) {
    return NextResponse.json({ error: "Only the class tutor can set homework" }, { status: 403 });
  }
  if (session.status === "CANCELLED") {
    return NextResponse.json({ error: "This class was cancelled" }, { status: 400 });
  }

  try {
    const data = homeworkSchema.parse(await request.json());
    const dueAt = new Date(data.dueAt);
    if (dueAt.getTime() < Date.now() + 5 * 60 * 1000) {
      return NextResponse.json({ error: "Choose a due time in the future" }, { status: 400 });
    }
    if (!ownHomeworkFile(data.attachmentUrl, authSession.user.id)) {
      return NextResponse.json({ error: "Upload the file again" }, { status: 400 });
    }
    const students = await homeworkStudents(session);
    if (students.length === 0) {
      return NextResponse.json({ error: "No student is booked into this class yet" }, { status: 400 });
    }
    const created = await prisma.homework.create({
      data: {
        tutoringSessionId: session.id,
        tutorId: session.tutorId,
        title: data.title,
        instructions: data.instructions,
        dueAt,
        attachmentUrl: data.attachmentUrl || null,
        attachmentName: data.attachmentUrl ? data.attachmentName || "Attachment" : null,
      },
    });
    await Promise.all(
      students.map((student) =>
        sendHomeworkSetEmail({
          to: student.email,
          studentName: student.name ?? "there",
          tutorName: session.tutor.name ?? "Your tutor",
          title: created.title,
          dueAt,
          timeZone: student.timeZone,
        }).catch((error: unknown) => console.error("[homework] email failed", error))
      )
    );
    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Invalid homework" }, { status: 400 });
    }
    throw error;
  }
}

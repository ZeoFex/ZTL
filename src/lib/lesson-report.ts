import { Prisma } from "@/generated/prisma";
import { sendLessonReportEmail, type LessonSummary } from "@/lib/email/lesson-report";
import { prisma } from "@/lib/prisma";
import { tallyLosses } from "@/lib/waec-marking";

/** Reports go out when the tutor saves notes after class, or this long after it ends. */
export const REPORT_DELAY_MS = 6 * 60 * 60 * 1000;
const REPORT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function missingTable(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2021" || error.code === "P2022")
  );
}

/** Students booked into a class. Tutor-made meetings put the tutor in studentId. */
export function sessionStudentIds(session: {
  studentId: string;
  tutorId: string;
  participants: Array<{ studentId: string }>;
}) {
  const ids = new Set(session.participants.map((participant) => participant.studentId));
  if (session.studentId !== session.tutorId) ids.add(session.studentId);
  return [...ids];
}

export async function buildLessonSummary(
  sessionId: string,
  studentId: string
): Promise<LessonSummary | null> {
  const session = await prisma.tutoringSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      title: true,
      subject: true,
      scheduledAt: true,
      recap: true,
      tutor: { select: { name: true } },
    },
  });
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { name: true, firstName: true, lastName: true },
  });
  if (!session || !student) return null;

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [attendance, star, quiz, homework, marked] = await Promise.all([
    prisma.sessionAttendance.findMany({
      where: { tutoringSessionId: sessionId, userId: studentId },
      select: { joinedAt: true, lastSeenAt: true },
    }),
    prisma.classStar
      .findUnique({
        where: { tutoringSessionId_studentId: { tutoringSessionId: sessionId, studentId } },
        select: { count: true },
      })
      .catch((error: unknown) => (missingTable(error) ? null : Promise.reject(error))),
    prisma.classQuizAnswer
      .findMany({ where: { tutoringSessionId: sessionId, studentId }, select: { correct: true } })
      .catch((error: unknown) => (missingTable(error) ? [] : Promise.reject(error))),
    prisma.homework
      .findMany({
        where: { tutoringSessionId: sessionId },
        select: { title: true, dueAt: true },
        orderBy: { dueAt: "asc" },
      })
      .catch((error: unknown) => (missingTable(error) ? [] : Promise.reject(error))),
    prisma.homeworkSubmission
      .findMany({
        where: { studentId, markedAt: { gte: since } },
        select: { lossReasons: true },
        take: 100,
      })
      .catch((error: unknown) => (missingTable(error) ? [] : Promise.reject(error))),
  ]);

  const minutes = attendance.reduce(
    (sum, row) => sum + Math.max(0, row.lastSeenAt.getTime() - row.joinedAt.getTime()),
    0
  );

  return {
    studentName:
      student.name?.trim() ||
      [student.firstName, student.lastName].filter(Boolean).join(" ") ||
      "Your child",
    tutorName: session.tutor.name?.trim() || "Their tutor",
    subject: session.subject?.trim() || session.title?.trim() || "lesson",
    scheduledAt: session.scheduledAt,
    attended: attendance.length > 0,
    minutesInClass: minutes >= 60_000 ? Math.round(minutes / 60_000) : null,
    stars: star?.count ?? 0,
    quizAnswered: quiz.length,
    quizRight: quiz.filter((answer) => answer.correct).length,
    notes: session.recap,
    homework,
    marksLost: tallyLosses(marked.map((row) => row.lossReasons)).map((reason) => ({
      label: reason.label,
      tip: reason.tip,
      count: reason.count,
    })),
  };
}

/**
 * Email the lesson report to the parent of every student in this class whose
 * parent registered them. Self-registered students get none. Each student's
 * parent gets one report per class, however often this runs.
 */
export async function sendLessonReports(sessionId: string) {
  const session = await prisma.tutoringSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      studentId: true,
      tutorId: true,
      participants: { select: { studentId: true } },
    },
  });
  if (!session || session.status !== "COMPLETED") return { sent: 0 };

  const studentIds = sessionStudentIds(session);
  if (studentIds.length === 0) return { sent: 0 };

  let profiles;
  let already;
  try {
    [profiles, already] = await Promise.all([
      prisma.studentProfile.findMany({
        where: { userId: { in: studentIds }, registeredByParent: true, parentEmail: { not: null } },
        select: {
          userId: true,
          parentName: true,
          parentEmail: true,
          user: { select: { timeZone: true } },
        },
      }),
      prisma.lessonReport.findMany({
        where: { tutoringSessionId: sessionId },
        select: { studentId: true },
      }),
    ]);
  } catch (error) {
    if (missingTable(error)) return { sent: 0 };
    throw error;
  }

  const done = new Set(already.map((row) => row.studentId));
  let sent = 0;
  for (const profile of profiles) {
    if (done.has(profile.userId) || !profile.parentEmail) continue;
    // Claim the report first, so two runs never email the same parent twice.
    try {
      await prisma.lessonReport.create({
        data: { tutoringSessionId: sessionId, studentId: profile.userId, sentTo: profile.parentEmail },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      throw error;
    }
    const summary = await buildLessonSummary(sessionId, profile.userId);
    if (!summary) continue;
    try {
      await sendLessonReportEmail({
        to: profile.parentEmail,
        parentName: profile.parentName?.trim() || "Parent",
        summary,
        timeZone: profile.user.timeZone,
      });
      sent += 1;
    } catch (error) {
      // Let a later run try again.
      await prisma.lessonReport
        .deleteMany({ where: { tutoringSessionId: sessionId, studentId: profile.userId } })
        .catch(() => undefined);
      console.error("[lesson-report] email failed", error);
    }
  }
  return { sent };
}

/** For the cron: classes that ended a while ago and may still owe reports. */
export async function sendDueLessonReports(now = new Date()) {
  const sessions = await prisma.tutoringSession.findMany({
    where: {
      status: "COMPLETED",
      endedAt: {
        lte: new Date(now.getTime() - REPORT_DELAY_MS),
        gte: new Date(now.getTime() - REPORT_WINDOW_MS),
      },
    },
    select: { id: true },
    orderBy: { endedAt: "desc" },
    take: 40,
  });
  let sent = 0;
  for (const session of sessions) {
    try {
      sent += (await sendLessonReports(session.id)).sent;
    } catch (error) {
      console.error("[lesson-report] class failed", session.id, error);
    }
  }
  return { checked: sessions.length, sent };
}

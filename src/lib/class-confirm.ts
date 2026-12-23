import { getAppBaseUrl } from "@/lib/app-url";
import { formatWhen } from "@/lib/email/booking";
import { sendEmail } from "@/lib/email/transport";
import { CONFIRM_LEAD_MS, UNCONFIRMED_FREE_CANCEL_MS, lessonSplit, signConfirmToken } from "@/lib/lesson-plan";
import { prisma } from "@/lib/prisma";
import { reportError } from "@/lib/report-error";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type Person = { id: string; email: string; name: string | null; timeZone: string | null };

const personSelect = { id: true, email: true, name: true, role: true, timeZone: true } as const;

function confirmLink(sessionId: string, userId: string) {
  const query = new URLSearchParams({ s: sessionId, u: userId, t: signConfirmToken(sessionId, userId) });
  return `${getAppBaseUrl()}/api/class-confirm?${query}`;
}

/** Students in a class: the booking student (unless the tutor holds that seat) and everyone who joined. */
function studentsOf(session: {
  tutorId: string;
  student: Person & { role: string };
  participants: { student: Person }[];
}) {
  const list: Person[] = [];
  if (session.student.role === "STUDENT" && session.student.id !== session.tutorId) list.push(session.student);
  for (const row of session.participants) {
    if (!list.some((person) => person.id === row.student.id)) list.push(row.student);
  }
  return list;
}

function planLine(durationMinutes: number) {
  const split = lessonSplit(durationMinutes);
  return `${split.total} minutes: ${split.teach} teaching, ${split.recap} recap, ${split.qa} questions`;
}

/** About an hour before: ask the tutor and the students to confirm they will be there. */
export async function sendDueConfirmRequests(now = new Date()) {
  const due = await prisma.tutoringSession.findMany({
    where: {
      status: "SCHEDULED",
      shareable: false,
      peerHosted: false,
      confirmAskedAt: null,
      scheduledAt: { gt: new Date(now.getTime() + UNCONFIRMED_FREE_CANCEL_MS), lte: new Date(now.getTime() + CONFIRM_LEAD_MS) },
    },
    include: {
      student: { select: personSelect },
      tutor: { select: personSelect },
      participants: { include: { student: { select: personSelect } } },
    },
    take: 40,
  });

  let sent = 0;
  for (const session of due) {
    const students = studentsOf(session);
    if (students.length === 0) continue;
    const claimed = await prisma.tutoringSession.updateMany({
      where: { id: session.id, confirmAskedAt: null },
      data: { confirmAskedAt: now },
    });
    if (claimed.count !== 1) continue;

    const title = session.title?.trim() || session.subject?.trim() || "your ZTL class";
    const people: (Person & { tutor: boolean })[] = [
      { ...session.tutor, tutor: true },
      ...students.map((student) => ({ ...student, tutor: false })),
    ];
    try {
      await Promise.all(
        people.map((person) => {
          const link = confirmLink(session.id, person.id);
          const when = formatWhen(session.scheduledAt, person.timeZone);
          const name = person.name ?? (person.tutor ? "Tutor" : "there");
          const extra = person.tutor
            ? "If you have not confirmed 15 minutes before the start, your students can cancel for free."
            : "Your tutor is asked to confirm too. If they have not confirmed 15 minutes before the start, you can cancel for free.";
          const text = `Hello ${name},

"${title}" starts in about an hour.

When: ${when}
Lesson plan: ${planLine(session.durationMinutes)}

Please confirm you will be there:
${link}

${extra}

Regards,
ZTL`;
          const html = `
    <p>Hello ${escapeHtml(name)},</p>
    <p><strong>${escapeHtml(title)}</strong> starts in about an hour.</p>
    <p><strong>When:</strong> ${escapeHtml(when)}<br><strong>Lesson plan:</strong> ${escapeHtml(planLine(session.durationMinutes))}</p>
    <p><a href="${link}" style="display:inline-block;padding:10px 16px;background:#0071E3;color:#fff;border-radius:8px;text-decoration:none">I will be there</a></p>
    <p>${escapeHtml(extra)}</p>
    <p>Regards,<br>ZTL</p>`.trim();
          return sendEmail({
            channel: "support",
            to: person.email,
            subject: `Confirm: ${title} starts in about an hour`,
            text,
            html,
          });
        })
      );
      sent += 1;
    } catch (error) {
      reportError("class-confirm-request", error);
    }
  }
  return { checked: due.length, sent };
}

/** 15 minutes before: tell students if the tutor has not confirmed, so they can cancel for free. */
export async function sendUnconfirmedNotices(now = new Date()) {
  const due = await prisma.tutoringSession.findMany({
    where: {
      status: "SCHEDULED",
      confirmAskedAt: { not: null },
      tutorConfirmedAt: null,
      unconfirmedNoticeAt: null,
      scheduledAt: { gt: now, lte: new Date(now.getTime() + UNCONFIRMED_FREE_CANCEL_MS) },
    },
    include: {
      student: { select: personSelect },
      tutor: { select: personSelect },
      participants: { include: { student: { select: personSelect } } },
    },
    take: 40,
  });

  let sent = 0;
  for (const session of due) {
    const claimed = await prisma.tutoringSession.updateMany({
      where: { id: session.id, unconfirmedNoticeAt: null, tutorConfirmedAt: null },
      data: { unconfirmedNoticeAt: now },
    });
    if (claimed.count !== 1) continue;
    const title = session.title?.trim() || session.subject?.trim() || "your ZTL class";
    const sessionsLink = `${getAppBaseUrl()}/student/classes`;
    try {
      await Promise.all(
        studentsOf(session).map((student) => {
          const name = student.name ?? "there";
          const text = `Hello ${name},

Your tutor has not confirmed "${title}" yet. It starts in less than 15 minutes.

You can still join, and the tutor may arrive. If you would rather not wait, you can cancel now for free and get your money back in full:
${sessionsLink}

Regards,
ZTL`;
          const html = `
    <p>Hello ${escapeHtml(name)},</p>
    <p>Your tutor has not confirmed <strong>${escapeHtml(title)}</strong> yet. It starts in less than 15 minutes.</p>
    <p>You can still join, and the tutor may arrive. If you would rather not wait, you can <a href="${sessionsLink}">cancel now for free</a> and get your money back in full.</p>
    <p>Regards,<br>ZTL</p>`.trim();
          return sendEmail({
            channel: "support",
            to: student.email,
            subject: `Your tutor has not confirmed ${title}`,
            text,
            html,
          });
        })
      );
      sent += 1;
    } catch (error) {
      reportError("class-unconfirmed-notice", error);
    }
  }
  return { checked: due.length, sent };
}

/** Record a confirmation from the email link. Returns what to show. */
export async function recordConfirmation(sessionId: string, userId: string) {
  const session = await prisma.tutoringSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      tutorId: true,
      studentId: true,
      status: true,
      title: true,
      subject: true,
      roomId: true,
      confirmedStudentIds: true,
      participants: { select: { studentId: true } },
    },
  });
  if (!session) return { ok: false as const, error: "Class not found" };
  if (session.status !== "SCHEDULED" && session.status !== "ACTIVE") {
    return { ok: false as const, error: "This class is no longer running" };
  }
  const title = session.title?.trim() || session.subject?.trim() || "your class";
  if (userId === session.tutorId) {
    await prisma.tutoringSession.updateMany({
      where: { id: session.id, tutorConfirmedAt: null },
      data: { tutorConfirmedAt: new Date() },
    });
    return { ok: true as const, title, roomId: session.roomId };
  }
  const isStudent =
    userId === session.studentId || session.participants.some((row) => row.studentId === userId);
  if (!isStudent) return { ok: false as const, error: "You are not in this class" };
  if (!session.confirmedStudentIds.includes(userId)) {
    await prisma.tutoringSession.update({
      where: { id: session.id },
      data: { confirmedStudentIds: { push: userId } },
    });
  }
  return { ok: true as const, title, roomId: session.roomId };
}

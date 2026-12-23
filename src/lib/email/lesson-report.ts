import { getAppBaseUrl } from "@/lib/app-url";
import { sendEmail } from "@/lib/email/transport";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatWhen(date: Date, timeZone?: string | null) {
  try {
    return date.toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: timeZone || "Africa/Accra",
    });
  } catch {
    return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  }
}

export type LessonSummary = {
  studentName: string;
  tutorName: string;
  subject: string;
  scheduledAt: Date;
  attended: boolean;
  minutesInClass: number | null;
  stars: number;
  quizAnswered: number;
  quizRight: number;
  notes: string | null;
  homework: Array<{ title: string; dueAt: Date }>;
  /** Marked homework in the last 30 days: where marks were lost, most first. */
  marksLost?: Array<{ label: string; tip: string; count: number }>;
};

export function buildLessonReportEmail(params: {
  parentName: string;
  summary: LessonSummary;
  timeZone?: string | null;
}) {
  const { summary } = params;
  const when = formatWhen(summary.scheduledAt, params.timeZone);
  const first = summary.studentName.split(" ")[0] || summary.studentName;
  const attendance = summary.attended
    ? summary.minutesInClass
      ? `Attended (about ${summary.minutesInClass} minutes)`
      : "Attended"
    : "Did not join this class";
  const quiz =
    summary.quizAnswered > 0
      ? `${summary.quizRight} of ${summary.quizAnswered} right`
      : "No quiz questions this class";
  const homeworkText =
    summary.homework.length > 0
      ? summary.homework
          .map((item) => `- ${item.title} (due ${formatWhen(item.dueAt, params.timeZone)})`)
          .join("\n")
      : "No homework set";

  const marksLost = (summary.marksLost ?? []).slice(0, 5);
  const marksLostText =
    marksLost.length > 0
      ? `${marksLost.map((item) => `- ${item.label}: ${item.count}`).join("\n")}\nWhat helps most: ${marksLost[0].tip}`
      : "";

  const subject = `ZTL — ${first}'s ${summary.subject} lesson report`;
  const text = `Hello ${params.parentName},

Here is how ${summary.studentName}'s ${summary.subject} lesson with ${summary.tutorName} on ${when} went.

Attendance: ${attendance}
Stars from the tutor: ${summary.stars}
In-class quiz: ${quiz}

Tutor's notes:
${summary.notes?.trim() || "The tutor did not add notes for this class."}

Homework:
${homeworkText}
${marksLostText ? `\nWhere marks were lost in marked homework (last 30 days):\n${marksLostText}\n` : ""}
You get this report because you registered ${first} on ZTL. Reply to this email if anything looks wrong.

Regards,
ZTL`;

  const row = (label: string, value: string) =>
    `<tr><td style="padding:8px 12px;color:#666666;border-bottom:1px solid #D2D2D7;width:42%">${escapeHtml(label)}</td><td style="padding:8px 12px;color:#161616;font-weight:600;border-bottom:1px solid #D2D2D7">${escapeHtml(value)}</td></tr>`;

  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#161616">
  <div style="background:#0A1628;color:#ffffff;padding:18px 20px;border-radius:12px 12px 0 0">
    <p style="margin:0;font-size:12px;letter-spacing:1px;color:#EEF6FF">ZTL LESSON REPORT</p>
    <p style="margin:6px 0 0;font-size:20px;font-weight:700">${escapeHtml(summary.studentName)} · ${escapeHtml(summary.subject)}</p>
    <p style="margin:4px 0 0;font-size:13px;color:#EEF6FF">${escapeHtml(summary.tutorName)} · ${escapeHtml(when)}</p>
  </div>
  <div style="border:1px solid #D2D2D7;border-top:none;border-radius:0 0 12px 12px;padding:18px 20px;background:#ffffff">
    <p style="margin:0 0 12px">Hello ${escapeHtml(params.parentName)},</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;background:#F5F3EF;border-radius:8px">
      ${row("Attendance", attendance)}
      ${row("Stars from the tutor", String(summary.stars))}
      ${row("In-class quiz", quiz)}
    </table>
    <p style="margin:18px 0 6px;font-weight:700;color:#0071E3">Tutor's notes</p>
    <p style="margin:0;white-space:pre-wrap;line-height:1.5">${escapeHtml(summary.notes?.trim() || "The tutor did not add notes for this class.")}</p>
    <p style="margin:18px 0 6px;font-weight:700;color:#0071E3">Homework</p>
    ${
      summary.homework.length > 0
        ? `<ul style="margin:0;padding-left:18px;line-height:1.6">${summary.homework
            .map(
              (item) =>
                `<li>${escapeHtml(item.title)} <span style="color:#666666">(due ${escapeHtml(formatWhen(item.dueAt, params.timeZone))})</span></li>`
            )
            .join("")}</ul>`
        : `<p style="margin:0;color:#666666">No homework set.</p>`
    }
    ${
      marksLost.length > 0
        ? `<p style="margin:18px 0 6px;font-weight:700;color:#0071E3">Where marks were lost (last 30 days)</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;background:#F5F3EF;border-radius:8px">
      ${marksLost.map((item) => row(item.label, `${item.count} mark${item.count === 1 ? "" : "s"}`)).join("")}
    </table>
    <p style="margin:8px 0 0;line-height:1.5"><strong>What helps most:</strong> ${escapeHtml(marksLost[0].tip)}</p>`
        : ""
    }
    <p style="margin:22px 0 0;font-size:12px;color:#86868B">You get this report because you registered ${escapeHtml(first)} on ZTL. Reply to this email if anything looks wrong.</p>
  </div>
</div>`.trim();

  return { subject, text, html };
}

export async function sendLessonReportEmail(params: {
  to: string;
  parentName: string;
  summary: LessonSummary;
  timeZone?: string | null;
}) {
  const email = buildLessonReportEmail(params);
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: email.subject,
    text: email.text,
    html: email.html,
  });
}

export async function sendParentWelcomeEmail(params: {
  to: string;
  parentName: string;
  childName: string;
}) {
  const text = `Hello ${params.parentName},

You registered ${params.childName} on ZTL. After each class you'll get a short lesson report at this address: attendance, stars, quiz results, the tutor's notes and any homework.

If you did not register this account, reply to this email and we will remove your address.

Regards,
ZTL`;
  const html = `
    <p>Hello ${escapeHtml(params.parentName)},</p>
    <p>You registered <strong>${escapeHtml(params.childName)}</strong> on ZTL. After each class you'll get a short lesson report at this address: attendance, stars, quiz results, the tutor's notes and any homework.</p>
    <p>If you did not register this account, reply to this email and we will remove your address.</p>
    <p>Regards,<br>ZTL</p>`.trim();
  return sendEmail({
    channel: "welcome",
    to: params.to,
    subject: `ZTL — ${params.childName} is set up`,
    text,
    html,
  });
}

export async function sendHomeworkSetEmail(params: {
  to: string;
  studentName: string;
  tutorName: string;
  title: string;
  dueAt: Date;
  timeZone?: string | null;
}) {
  const link = `${getAppBaseUrl()}/student/homework`;
  const due = formatWhen(params.dueAt, params.timeZone);
  const text = `Hello ${params.studentName},

${params.tutorName} set new homework: ${params.title}
Due: ${due}

Open it here: ${link}

Regards,
ZTL`;
  const html = `
    <p>Hello ${escapeHtml(params.studentName)},</p>
    <p>${escapeHtml(params.tutorName)} set new homework: <strong>${escapeHtml(params.title)}</strong></p>
    <p>Due: ${escapeHtml(due)}</p>
    <p><a href="${link}">Open your homework</a></p>
    <p>Regards,<br>ZTL</p>`.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `ZTL — New homework: ${params.title}`,
    text,
    html,
  });
}

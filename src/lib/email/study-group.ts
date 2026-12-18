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

function when(date: Date, timeZone?: string | null) {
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

export async function sendGroupInviteToTutor(params: {
  to: string;
  tutorName: string;
  groupName: string;
  memberCount: number;
  invitedBy: string;
  subject: string;
  scheduledAt: Date;
  durationMinutes: number;
  message?: string | null;
  timeZone?: string | null;
}) {
  const link = `${getAppBaseUrl()}/tutor/group-invites`;
  const at = when(params.scheduledAt, params.timeZone);
  const text = `Hello ${params.tutorName},

${params.invitedBy} invited you to teach their study group "${params.groupName}" (${params.memberCount} students).

Topic: ${params.subject}
Time: ${at} (${params.durationMinutes} minutes)
${params.message ? `\nTheir message: ${params.message}\n` : ""}
Accept or decline here: ${link}

Regards,
ZTL`;
  const html = `
    <p>Hello ${escapeHtml(params.tutorName)},</p>
    <p>${escapeHtml(params.invitedBy)} invited you to teach their study group <strong>${escapeHtml(params.groupName)}</strong> (${params.memberCount} students).</p>
    <p><strong>Topic:</strong> ${escapeHtml(params.subject)}<br><strong>Time:</strong> ${escapeHtml(at)} (${params.durationMinutes} minutes)</p>
    ${params.message ? `<p><strong>Their message:</strong> ${escapeHtml(params.message)}</p>` : ""}
    <p><a href="${link}">Accept or decline</a></p>
    <p>Regards,<br>ZTL</p>`.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `Study group invite: ${params.groupName}`,
    text,
    html,
  });
}

export async function sendGroupClassBooked(params: {
  to: string;
  name: string;
  groupName: string;
  tutorName: string;
  subject: string;
  scheduledAt: Date;
  roomId: string;
  timeZone?: string | null;
}) {
  const link = `${getAppBaseUrl()}/classroom/${params.roomId}`;
  const at = when(params.scheduledAt, params.timeZone);
  const text = `Hello ${params.name},

${params.tutorName} accepted your study group's invite. "${params.groupName}" has a class on ${params.subject}.

Time: ${at}
Join here at that time: ${link}

Regards,
ZTL`;
  const html = `
    <p>Hello ${escapeHtml(params.name)},</p>
    <p>${escapeHtml(params.tutorName)} accepted your study group's invite. <strong>${escapeHtml(params.groupName)}</strong> has a class on ${escapeHtml(params.subject)}.</p>
    <p><strong>Time:</strong> ${escapeHtml(at)}</p>
    <p><a href="${link}">Join the class</a></p>
    <p>Regards,<br>ZTL</p>`.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `${params.tutorName} will teach ${params.groupName}`,
    text,
    html,
  });
}

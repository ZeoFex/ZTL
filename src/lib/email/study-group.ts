import { getAppBaseUrl } from "@/lib/app-url";
import { sendEmail } from "@/lib/email/transport";
import { formatPesewas } from "@/lib/payments/fees";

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

/** The tutor accepted and set a price: each member pays their share to join. */
export async function sendGroupClassPriced(params: {
  to: string;
  name: string;
  groupId: string;
  groupName: string;
  tutorName: string;
  subject: string;
  scheduledAt: Date;
  priceTotal: number;
  memberCount: number;
  shareTotal: number;
  timeZone?: string | null;
}) {
  const link = `${getAppBaseUrl()}/student/groups/${params.groupId}`;
  const at = when(params.scheduledAt, params.timeZone);
  const price = formatPesewas(params.priceTotal);
  const share = formatPesewas(params.shareTotal);
  const text = `Hello ${params.name},

${params.tutorName} will teach "${params.groupName}" on ${params.subject}.

Time: ${at}
Price for the class: ${price}, split between ${params.memberCount} members.
Your share: ${share} (including ZTL's service fee).

Pay your share to join the class: ${link}
If the group wants to suggest a different price, you can ask from the same page before anyone pays.

Regards,
ZTL`;
  const html = `
    <p>Hello ${escapeHtml(params.name)},</p>
    <p>${escapeHtml(params.tutorName)} will teach <strong>${escapeHtml(params.groupName)}</strong> on ${escapeHtml(params.subject)}.</p>
    <p><strong>Time:</strong> ${escapeHtml(at)}<br>
    <strong>Price for the class:</strong> ${escapeHtml(price)}, split between ${params.memberCount} members<br>
    <strong>Your share:</strong> ${escapeHtml(share)} (including ZTL's service fee)</p>
    <p><a href="${link}">Pay your share to join</a></p>
    <p>If the group wants to suggest a different price, you can ask from the same page before anyone pays.</p>
    <p>Regards,<br>ZTL</p>`.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `Pay your share: ${params.groupName} class with ${params.tutorName}`,
    text,
    html,
  });
}

/** The group asked the tutor for a different price. */
export async function sendGroupPriceCounter(params: {
  to: string;
  tutorName: string;
  groupName: string;
  askedBy: string;
  counterPrice: number;
  note?: string | null;
}) {
  const link = `${getAppBaseUrl()}/tutor/group-invites`;
  const price = formatPesewas(params.counterPrice);
  const text = `Hello ${params.tutorName},

${params.askedBy} from "${params.groupName}" asked if you would teach the class for ${price} in total.
${params.note ? `\nTheir note: ${params.note}\n` : ""}
The invite is open again. Accept at this price, set another, or decline: ${link}

Regards,
ZTL`;
  const html = `
    <p>Hello ${escapeHtml(params.tutorName)},</p>
    <p>${escapeHtml(params.askedBy)} from <strong>${escapeHtml(params.groupName)}</strong> asked if you would teach the class for <strong>${escapeHtml(price)}</strong> in total.</p>
    ${params.note ? `<p><strong>Their note:</strong> ${escapeHtml(params.note)}</p>` : ""}
    <p><a href="${link}">Answer the invite</a></p>
    <p>Regards,<br>ZTL</p>`.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `${params.groupName} suggested a price`,
    text,
    html,
  });
}

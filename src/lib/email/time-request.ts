import { formatWhen } from "@/lib/email/booking";
import { sendEmail } from "@/lib/email/transport";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Tell the tutor a student asked for a new time. */
export async function sendTimeRequestToTutor(params: {
  to: string;
  tutorName: string;
  studentName: string;
  subject: string;
  proposedAt: Date;
  durationMinutes: number;
  message: string | null;
  timeZone?: string | null;
  reviewUrl: string;
}) {
  const when = formatWhen(params.proposedAt, params.timeZone);
  const note = params.message ? `\nTheir message: "${params.message}"\n` : "";
  const text = `Hello ${params.tutorName},

${params.studentName} would like a ${params.durationMinutes}-minute ${params.subject} lesson at a time outside your open hours.

Requested time: ${when}
${note}
Nothing is booked until you accept. Accept or decline here:
${params.reviewUrl}

Regards,
ZTL Support`;
  const html = `
    <p>Hello ${escapeHtml(params.tutorName)},</p>
    <p>${escapeHtml(params.studentName)} would like a ${params.durationMinutes}-minute ${escapeHtml(params.subject)} lesson at a time outside your open hours.</p>
    <p><strong>Requested time:</strong> ${escapeHtml(when)}</p>
    ${params.message ? `<p><strong>Their message:</strong> ${escapeHtml(params.message)}</p>` : ""}
    <p>Nothing is booked until you accept.</p>
    <p><a href="${params.reviewUrl}">Accept or decline</a></p>
    <p>Regards,<br>ZTL Support</p>
  `.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `[ZTL] ${params.studentName} asked for a lesson time`,
    text,
    html,
  });
}

/** Tell the student the tutor declined. Acceptance uses the normal booking emails. */
export async function sendTimeRequestDeclined(params: {
  to: string;
  studentName: string;
  tutorName: string;
  subject: string;
  proposedAt: Date;
  note: string | null;
  timeZone?: string | null;
  bookUrl: string;
}) {
  const when = formatWhen(params.proposedAt, params.timeZone);
  const note = params.note ? `\nTheir note: "${params.note}"\n` : "";
  const text = `Hello ${params.studentName},

${params.tutorName} can't take your ${params.subject} lesson at ${when}.
${note}
You can pick one of their open hours or ask for another time:
${params.bookUrl}

Regards,
ZTL Support`;
  const html = `
    <p>Hello ${escapeHtml(params.studentName)},</p>
    <p>${escapeHtml(params.tutorName)} can't take your ${escapeHtml(params.subject)} lesson at ${escapeHtml(when)}.</p>
    ${params.note ? `<p><strong>Their note:</strong> ${escapeHtml(params.note)}</p>` : ""}
    <p><a href="${params.bookUrl}">Pick an open hour or ask for another time</a></p>
    <p>Regards,<br>ZTL Support</p>
  `.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `[ZTL] ${params.tutorName} can't make that time`,
    text,
    html,
  });
}

/** The tutor accepted; the student pays to confirm the lesson. */
export async function sendTimeRequestPayNow(params: {
  to: string;
  studentName: string;
  tutorName: string;
  subject: string;
  proposedAt: Date;
  timeZone?: string | null;
  total: string;
  payUrl: string;
}) {
  const when = formatWhen(params.proposedAt, params.timeZone);
  const text = `Hello ${params.studentName},

${params.tutorName} accepted your ${params.subject} lesson at ${when}.

Pay ${params.total} to confirm it. The lesson is booked as soon as your payment goes through:
${params.payUrl}

Regards,
ZTL Support`;
  const html = `
    <p>Hello ${escapeHtml(params.studentName)},</p>
    <p>${escapeHtml(params.tutorName)} accepted your ${escapeHtml(params.subject)} lesson at <strong>${escapeHtml(when)}</strong>.</p>
    <p>Pay <strong>${escapeHtml(params.total)}</strong> to confirm it. The lesson is booked as soon as your payment goes through.</p>
    <p><a href="${params.payUrl}">Pay and confirm</a></p>
    <p>Regards,<br>ZTL Support</p>
  `.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `[ZTL] ${params.tutorName} accepted your lesson time`,
    text,
    html,
  });
}

/** Tell a tutor that a student asked all tutors of a subject for a lesson. */
export async function sendOpenRequestToTutor(params: {
  to: string;
  tutorName: string;
  subject: string;
  proposedAt: Date;
  durationMinutes: number;
  message: string | null;
  timeZone?: string | null;
  reviewUrl: string;
}) {
  const when = formatWhen(params.proposedAt, params.timeZone);
  const note = params.message ? `\nThe student wrote: "${params.message}"\n` : "";
  const text = `Hello ${params.tutorName},

A student is looking for a ${params.durationMinutes}-minute ${params.subject} lesson. Every ${params.subject} tutor on ZTL can see this request.

Requested time: ${when}
${note}
The first tutor to take it gets the class. Take it here:
${params.reviewUrl}

Regards,
ZTL Support`;
  const html = `
    <p>Hello ${escapeHtml(params.tutorName)},</p>
    <p>A student is looking for a ${params.durationMinutes}-minute ${escapeHtml(params.subject)} lesson. Every ${escapeHtml(params.subject)} tutor on ZTL can see this request.</p>
    <p><strong>Requested time:</strong> ${escapeHtml(when)}</p>
    ${params.message ? `<p>The student wrote: &ldquo;${escapeHtml(params.message)}&rdquo;</p>` : ""}
    <p>The first tutor to take it gets the class.</p>
    <p><a href="${params.reviewUrl}">See the request</a></p>
    <p>Regards,<br>ZTL Support</p>
  `.trim();
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: `[ZTL] A student needs a ${params.subject} tutor`,
    text,
    html,
  });
}

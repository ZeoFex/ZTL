import { BRAND_EMAIL } from "@/lib/brand";
import { getSupportFrom, sendEmail } from "@/lib/email/transport";

/**
 * Emails for account deletion requests. Wording rule: no promised response
 * times ("as soon as possible"); every subject is tagged [ZTL] by sendEmail.
 */

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type DeletionEmail =
  | { kind: "received"; reason: string }
  | { kind: "approved" }
  | { kind: "declined"; note: string }
  | { kind: "admin-alert"; userName: string; userEmail: string; role: string; reason: string; reviewUrl: string };

function content(item: DeletionEmail): { subject: string; lines: string[] } {
  switch (item.kind) {
    case "received":
      return {
        subject: "[ZTL] We received your request to delete your account",
        lines: [
          "We received your request to permanently delete your ZTL account.",
          `The reason you gave: ${item.reason}`,
          "An admin will review it and we will email you as soon as possible. Your account keeps working until then, and you can cancel the request from your account settings.",
          "If you did not ask for this, sign in and cancel the request, then change your password.",
        ],
      };
    case "approved":
      return {
        subject: "[ZTL] Your account has been deleted",
        lines: [
          "Your ZTL account has been deleted. Your name, email, phone, photo and other personal details have been removed, and you can no longer sign in.",
          "Lessons, files and recordings shared on ZTL stay with ZeoFex, as set out in the ZTL terms, and no longer show your name.",
          "If you want to use ZTL again later, you are welcome to make a new account with this email.",
        ],
      };
    case "declined":
      return {
        subject: "[ZTL] About your request to delete your account",
        lines: [
          "An admin looked at your request to delete your ZTL account and did not approve it this time. Your account has not been deleted.",
          `Note from the admin: ${item.note}`,
          "You can reply to this email if you have questions, or send a new request from your account settings.",
        ],
      };
    case "admin-alert":
      return {
        subject: `[ZTL] Account deletion request: ${item.userName}`,
        lines: [
          `${item.userName} (${item.userEmail}, ${item.role.toLowerCase()}) asked for their ZTL account to be permanently deleted.`,
          `Their reason: ${item.reason}`,
          `Nothing is deleted until an admin approves. Review it here: ${item.reviewUrl}`,
        ],
      };
  }
}

const SOURCE: Record<DeletionEmail["kind"], string> = {
  received: "Account settings > Delete my account",
  approved: "Account deletion request",
  declined: "Account deletion request",
  "admin-alert": "Account settings > Delete my account",
};

export function buildDeletionEmail(params: { name?: string | null; item: DeletionEmail }) {
  const { subject, lines } = content(params.item);
  const greeting = `Hello ${params.name?.trim() || "there"},`;
  const footer = `This is an automatic message from ZTL (Zeofex Teaching and Learning), sent from: ${SOURCE[params.item.kind]}. If you need help, reply to this email or write to ${BRAND_EMAIL}.`;
  const text = [greeting, "", ...lines.flatMap((line) => [line, ""]), "Regards,", "ZTL", "", footer].join("\n");
  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#161616;line-height:1.55">
  <p style="margin:0 0 12px">${escapeHtml(greeting)}</p>
  ${lines.map((line) => `<p style="margin:0 0 12px">${escapeHtml(line)}</p>`).join("\n  ")}
  <p style="margin:0 0 18px">Regards,<br>ZTL</p>
  <p style="margin:0;font-size:12px;color:#86868B;border-top:1px solid #D2D2D7;padding-top:10px">${escapeHtml(footer)}</p>
</div>`.trim();
  return { subject, text, html };
}

/** Never fails the request that triggered it. */
export async function sendDeletionEmail(params: { to: string | null | undefined; name?: string | null; item: DeletionEmail }) {
  if (!params.to) return;
  const email = buildDeletionEmail(params);
  try {
    await sendEmail({ channel: "support", from: getSupportFrom(), to: params.to, subject: email.subject, text: email.text, html: email.html });
  } catch (error) {
    console.error("[ZTL email] account deletion email failed", params.item.kind, error);
  }
}

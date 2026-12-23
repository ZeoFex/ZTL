import { BRAND_EMAIL } from "@/lib/brand";
import { getSupportFrom, sendEmail } from "@/lib/email/transport";

/**
 * "We received it" emails: sent automatically when someone sends ZTL
 * something that a person on the team has to look at.
 */
export type Received =
  | { kind: "report"; targetName: string; className: string }
  | { kind: "tutor-documents"; awaitingRecommendation?: boolean }
  | { kind: "recording-download"; className: string }
  | { kind: "library-download"; bookTitle: string; reason: string; intendedUse: string };

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Which ZTL page the message came from, so support can tell at a glance. */
const SOURCE: Record<Received["kind"], string> = {
  report: "Class report",
  "tutor-documents": "Tutor application",
  "recording-download": "Recording download request",
  "library-download": "Library download request",
};

function content(item: Received): { subject: string; lines: string[] } {
  switch (item.kind) {
    case "report":
      return {
        subject: "[ZTL] We received your report",
        lines: [
          `Thank you for telling us. We received your report about ${item.targetName} in ${item.className}.`,
          "Someone from our team will look into it and get back to you as soon as possible. We do not tell the person you reported who sent it.",
          "If you or someone else is in danger right now, call the police on 191 or the emergency line 112.",
        ],
      };
    case "tutor-documents":
      return {
        subject: "[ZTL] We received your tutor documents",
        lines: [
          "Thank you for applying to teach on ZTL. We received your verification documents.",
          item.awaitingRecommendation
            ? "We have asked your recommender for their reference. Once it arrives, our team will check your application and get back to you as soon as possible."
            : "Our team checks every tutor before they can take classes. Someone from our team will get back to you as soon as possible.",
        ],
      };
    case "recording-download":
      return {
        subject: "[ZTL] We received your download request",
        lines: [
          `We received your request to download the recording of ${item.className}.`,
          "An admin will review it. You can see whether it has been approved on the recording page in ZTL.",
        ],
      };
    case "library-download":
      return {
        subject: `[ZTL] We received your request for “${item.bookTitle}”`,
        lines: [
          `We received your request to download “${item.bookTitle}” from the ZTL Library.`,
          `Why you need a copy: ${item.reason}`,
          `How you will use it: ${item.intendedUse}`,
          "An admin will review it. You will see the answer on the book's page in the Library.",
        ],
      };
  }
}

export function buildReceivedEmail(params: { name?: string | null; item: Received }) {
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

/** Send it without ever failing the request that triggered it. */
export async function sendReceivedEmail(params: { to: string | null | undefined; name?: string | null; item: Received }) {
  if (!params.to) return;
  const email = buildReceivedEmail(params);
  try {
    await sendEmail({ channel: "support", from: getSupportFrom(), to: params.to, subject: email.subject, text: email.text, html: email.html });
  } catch (error) {
    console.error("[ZTL email] received-confirmation failed", params.item.kind, error);
  }
}

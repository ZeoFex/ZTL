import { sendEmail } from "@/lib/email/transport";
import { adminVerificationUrl, loginUrl } from "@/lib/app-url";
import { checklistLabel } from "@/lib/constants/tutor-verification-checklist";
import { sendWelcomeEmail } from "@/lib/email/welcome";

/** @deprecated Prefer sendWelcomeEmail — kept for callers that still import this name. */
export async function sendTutorAccountEmail(params: {
  to: string;
  tutorName: string;
}) {
  return sendWelcomeEmail({
    to: params.to,
    name: params.tutorName,
    role: "TUTOR",
  });
}

export function buildTutorAccountEmail(params: {
  tutorName: string;
  loginPageUrl?: string;
}) {
  const loginPage = params.loginPageUrl ?? loginUrl();

  const body = `Hello ${params.tutorName},

Thank you for registering on ZTL as a tutor.

Your account has been created. Please log in using the link below to complete verification and upload your documents:

${loginPage}

If you did not create this account, you can ignore this email.

Regards,
ZTL`;

  return {
    subject: "Welcome to ZTL — your account is ready",
    body,
  };
}

export function buildTutorDecisionEmail(params: {
  tutorName: string;
  approved: boolean;
  loginPageUrl?: string;
}) {
  const loginPage = params.loginPageUrl ?? loginUrl();

  if (params.approved) {
    const body = `Hello ${params.tutorName},

Your tutor application on ZTL has been approved. You can now sign in and start teaching:

${loginPage}

Regards,
ZTL Admin`;

    return { subject: "[ZTL] Your tutor application was approved", body };
  }

  const body = `Hello ${params.tutorName},

After reviewing your documents, we are unable to approve your tutor application on ZTL at this time.

If you believe this was a mistake, contact support or re-apply with updated documents.

Regards,
ZTL Admin`;

  return { subject: "[ZTL] Tutor application update", body };
}

export async function sendTutorDecisionEmail(params: {
  to: string;
  tutorName: string;
  approved: boolean;
}) {
  const email = buildTutorDecisionEmail({
    tutorName: params.tutorName,
    approved: params.approved,
  });
  return sendEmail({
    channel: "support",
    to: params.to,
    subject: email.subject,
    text: email.body,
  });
}

export function buildSuperadminRecommendationEmail(params: {
  tutorName: string;
  tutorEmail: string;
  reviewerName: string;
  checkedItems: string[];
  reviewPageUrl?: string;
}) {
  const reviewPage = params.reviewPageUrl ?? adminVerificationUrl("awaiting_final");
  const checklistLines = params.checkedItems
    .map((id) => `  • ${checklistLabel(id)}`)
    .join("\n");

  const body = `Hello,

A sub-admin has recommended a tutor for your final approval on ZTL.

Tutor: ${params.tutorName} (${params.tutorEmail})
Reviewed by: ${params.reviewerName}
Sub-admin checklist (items they verified):
${checklistLines}

You are the final approver. The tutor cannot access their dashboard until you approve.

Review and give final approval:
${reviewPage}

Regards,
ZTL`;

  return {
    subject: `[ZTL] Tutor ready for final approval: ${params.tutorName}`,
    body,
  };
}

export async function notifySuperadminsOfTutorRecommendation(params: {
  tutorName: string;
  tutorEmail: string;
  reviewerName: string;
  checkedItems: string[];
  superadminEmails: string[];
}) {
  if (params.superadminEmails.length === 0) return;

  const email = buildSuperadminRecommendationEmail({
    tutorName: params.tutorName,
    tutorEmail: params.tutorEmail,
    reviewerName: params.reviewerName,
    checkedItems: params.checkedItems,
  });

  await Promise.all(
    params.superadminEmails.map((to) =>
      sendEmail({
        channel: "support",
        to,
        subject: email.subject,
        text: email.body,
      })
    )
  );
}

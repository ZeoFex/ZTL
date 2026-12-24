import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { z } from "zod";
import { sendEmail } from "@/lib/email/transport";
import { prisma } from "@/lib/prisma";
import { HOST_TITLES, hostDisplayName } from "@/lib/host/titles";

export const HOST_CODE_MINUTES = 30;
export const HOST_CODE_MAX_ATTEMPTS = 5;
export const HOST_CODE_MAX_SENDS = 5;

export const hostSignupSchema = z
  .object({
    email: z.string().trim().min(3).max(200),
    title: z.enum(HOST_TITLES, { message: "Choose your title" }),
    firstName: z.string().trim().min(1, "Enter your first name").max(60),
    lastName: z.string().trim().min(1, "Enter your last name").max(60),
    college: z.string().trim().max(120).optional().default(""),
    faculty: z.string().trim().max(120).optional().default(""),
    department: z.string().trim().min(2, "Enter your department").max(120),
    password: z.string().min(8, "Password must be at least 8 characters").max(200),
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { message: "Accept the ZTL Terms to continue" }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export function hashCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export function newSignupCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function newLinkToken() {
  return randomBytes(24).toString("hex");
}

export function codeMatches(code: string, storedHash: string) {
  const given = Buffer.from(hashCode(code.replace(/\D/g, "")), "hex");
  const stored = Buffer.from(storedHash, "hex");
  return given.length === stored.length && timingSafeEqual(given, stored);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendHostCodeEmail(params: {
  to: string;
  firstName: string;
  code: string;
  link: string;
}) {
  const text = `Hello ${params.firstName},

Your ZTL Host sign-up code is ${params.code}

Type it on the sign-up page, or open this link to confirm your school email:
${params.link}

The code works for ${HOST_CODE_MINUTES} minutes. If you did not sign up for ZTL, you can ignore this email.

Regards,
ZTL`;
  const html = `
    <p>Hello ${escapeHtml(params.firstName)},</p>
    <p>Your ZTL Host sign-up code is</p>
    <p style="font-size:26px;font-weight:700;letter-spacing:6px">${params.code}</p>
    <p>Type it on the sign-up page, or <a href="${params.link}">confirm your school email here</a>.</p>
    <p>The code works for ${HOST_CODE_MINUTES} minutes. If you did not sign up for ZTL, you can ignore this email.</p>
    <p>Regards,<br>ZTL</p>
  `.trim();
  await sendEmail({
    channel: "welcome",
    to: params.to,
    subject: `Your Host sign-up code: ${params.code}`,
    text,
    html,
  });
}

/** Turn a confirmed sign-up into a Host account. Returns the new user's email. */
export async function completeHostSignup(
  signupId: string,
  school: { schoolDomain: string; schoolName: string }
) {
  const signup = await prisma.hostSignup.findUnique({ where: { id: signupId } });
  if (!signup) return { ok: false as const, error: "This sign-up has already been used or has expired." };
  const existing = await prisma.user.findUnique({ where: { email: signup.email } });
  if (existing) {
    await prisma.hostSignup.delete({ where: { id: signup.id } }).catch(() => undefined);
    return { ok: false as const, error: "An account with this email already exists. Sign in instead." };
  }
  const now = new Date();
  await prisma.$transaction([
    prisma.user.create({
      data: {
        email: signup.email,
        firstName: signup.firstName,
        lastName: signup.lastName,
        name: hostDisplayName(signup.title, signup.firstName, signup.lastName),
        passwordHash: signup.passwordHash,
        emailVerified: now,
        termsAcceptedAt: now,
        role: "HOST",
        hostProfile: {
          create: {
            title: signup.title,
            college: signup.college,
            faculty: signup.faculty,
            department: signup.department,
            schoolDomain: school.schoolDomain,
            schoolName: school.schoolName,
          },
        },
      },
    }),
    prisma.hostSignup.delete({ where: { id: signup.id } }),
  ]);
  return { ok: true as const, email: signup.email };
}

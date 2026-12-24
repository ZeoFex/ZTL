import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { sendEmail } from "@/lib/email/transport";
import { prisma } from "@/lib/prisma";

export const EMAIL_CODE_MINUTES = 30;
export const EMAIL_CODE_MAX_ATTEMPTS = 5;
export const EMAIL_CODE_MAX_SENDS_PER_HOUR = 5;

function hash(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export function codeMatchesHash(code: string, storedHash: string) {
  const given = Buffer.from(hash(code.replace(/\D/g, "")), "hex");
  const stored = Buffer.from(storedHash, "hex");
  return given.length === stored.length && timingSafeEqual(given, stored);
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Send (or send again) the 6-digit code. Returns an error message when sending is paused. */
export async function issueEmailCode(user: { id: string; email: string; name: string | null }, baseUrl: string) {
  const existing = await prisma.emailCode.findUnique({ where: { userId: user.id } });
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const inWindow = existing && existing.windowStart.getTime() > hourAgo;
  if (inWindow && existing.sentCount >= EMAIL_CODE_MAX_SENDS_PER_HOUR) {
    return { ok: false as const, error: "Too many codes were sent. Try again in an hour." };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const linkToken = randomBytes(24).toString("hex");
  const fields = {
    codeHash: hash(code),
    linkToken,
    attempts: 0,
    expiresAt: new Date(Date.now() + EMAIL_CODE_MINUTES * 60 * 1000),
  };
  await prisma.emailCode.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...fields },
    update: inWindow
      ? { ...fields, sentCount: { increment: 1 } }
      : { ...fields, sentCount: 1, windowStart: new Date() },
  });

  const link = `${baseUrl}/api/account/email-code/verify?token=${linkToken}`;
  const name = user.name?.split(" ")[0] || "there";
  await sendEmail({
    channel: "welcome",
    to: user.email,
    subject: `Your email code: ${code}`,
    text: `Hello ${name},

Your ZTL code is ${code}

Type it on the ZTL page, or open this link to confirm your email:
${link}

The code works for ${EMAIL_CODE_MINUTES} minutes. If you did not sign up for ZTL, you can ignore this email.

Regards,
ZTL`,
    html: `
      <p>Hello ${escapeHtml(name)},</p>
      <p>Your ZTL code is</p>
      <p style="font-size:26px;font-weight:700;letter-spacing:6px">${code}</p>
      <p>Type it on the ZTL page, or <a href="${link}">confirm your email here</a>.</p>
      <p>The code works for ${EMAIL_CODE_MINUTES} minutes. If you did not sign up for ZTL, you can ignore this email.</p>
      <p>Regards,<br>ZTL</p>
    `.trim(),
  });
  return { ok: true as const };
}

async function markVerified(userId: string) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { emailVerified: new Date() } }),
    prisma.emailCode.deleteMany({ where: { userId } }),
  ]);
}

export async function confirmEmailCode(userId: string, code: string) {
  const row = await prisma.emailCode.findUnique({ where: { userId } });
  if (!row || row.expiresAt < new Date()) {
    return { ok: false as const, error: "This code has expired. Send a new one." };
  }
  if (row.attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
    return { ok: false as const, error: "Too many wrong codes. Send a new one." };
  }
  if (!codeMatchesHash(code, row.codeHash)) {
    await prisma.emailCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    return { ok: false as const, error: "That code is not right. Check the email and try again." };
  }
  await markVerified(userId);
  return { ok: true as const };
}

export async function confirmEmailLink(token: string) {
  if (!token) return false;
  const row = await prisma.emailCode.findUnique({ where: { linkToken: token } });
  if (!row || row.expiresAt < new Date()) return false;
  await markVerified(row.userId);
  return true;
}

/** True while a new account still has to confirm its email. */
export function needsEmailCode(user: { emailCodeRequired: boolean; emailVerified: Date | null }) {
  return user.emailCodeRequired && !user.emailVerified;
}

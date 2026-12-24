import { NextResponse } from "next/server";
import { z } from "zod";
import { getAppBaseUrlFromRequest } from "@/lib/app-url";
import { checkSchoolEmail } from "@/lib/host/school-email";
import { HOST_CODE_MAX_ATTEMPTS, codeMatches, completeHostSignup } from "@/lib/host/signup";
import { prisma } from "@/lib/prisma";

const codeSchema = z.object({ email: z.string().trim().min(3), code: z.string().trim().min(6).max(12) });

/** Step 2 of Host sign-up: the 6-digit code typed on the page. */
export async function POST(request: Request) {
  const parsed = codeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter the 6-digit code from the email." }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const signup = await prisma.hostSignup.findUnique({ where: { email } });
  if (!signup || signup.expiresAt < new Date()) {
    return NextResponse.json({ error: "This code has expired. Send a new one." }, { status: 410 });
  }
  if (signup.attempts >= HOST_CODE_MAX_ATTEMPTS) {
    return NextResponse.json({ error: "Too many wrong codes. Send a new one." }, { status: 429 });
  }
  if (!codeMatches(parsed.data.code, signup.codeHash)) {
    await prisma.hostSignup.update({ where: { id: signup.id }, data: { attempts: { increment: 1 } } });
    return NextResponse.json({ error: "That code is not right. Check the email and try again." }, { status: 400 });
  }
  const school = checkSchoolEmail(email);
  if (!school.ok) return NextResponse.json({ error: school.error }, { status: 400 });
  const done = await completeHostSignup(signup.id, school);
  if (!done.ok) return NextResponse.json({ error: done.error }, { status: 409 });
  return NextResponse.json({ ok: true });
}

/** The link in the email confirms the address without typing the code. */
export async function GET(request: Request) {
  const base = getAppBaseUrlFromRequest(request);
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const signup = token ? await prisma.hostSignup.findUnique({ where: { linkToken: token } }) : null;
  if (!signup || signup.expiresAt < new Date()) {
    return NextResponse.redirect(`${base}/signup/host?link=expired`);
  }
  const school = checkSchoolEmail(signup.email);
  if (!school.ok) return NextResponse.redirect(`${base}/signup/host?link=expired`);
  const done = await completeHostSignup(signup.id, school);
  if (!done.ok) return NextResponse.redirect(`${base}/login?verified=exists`);
  return NextResponse.redirect(`${base}/login?verified=host`);
}

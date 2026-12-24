import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getAppBaseUrlFromRequest } from "@/lib/app-url";
import { checkSchoolEmail } from "@/lib/host/school-email";
import {
  HOST_CODE_MAX_SENDS,
  HOST_CODE_MINUTES,
  hashCode,
  hostSignupSchema,
  newLinkToken,
  newSignupCode,
  sendHostCodeEmail,
} from "@/lib/host/signup";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

/** Step 1 of Host sign-up: check the school email and send the code. */
export async function POST(request: Request) {
  try {
    const data = hostSignupSchema.parse(await request.json());
    const school = checkSchoolEmail(data.email);
    if (!school.ok) {
      return NextResponse.json({ error: school.error }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email: school.email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Sign in instead." },
        { status: 409 }
      );
    }

    const previous = await prisma.hostSignup.findUnique({ where: { email: school.email } });
    const recent = previous && previous.createdAt.getTime() > Date.now() - 60 * 60 * 1000;
    if (recent && previous.sentCount >= HOST_CODE_MAX_SENDS) {
      return NextResponse.json(
        { error: "Too many codes were sent to this email. Try again in an hour." },
        { status: 429 }
      );
    }

    const code = newSignupCode();
    const linkToken = newLinkToken();
    const fields = {
      title: data.title,
      firstName: data.firstName,
      lastName: data.lastName,
      college: data.college,
      faculty: data.faculty,
      department: data.department,
      passwordHash: await hashPassword(data.password),
      codeHash: hashCode(code),
      linkToken,
      attempts: 0,
      expiresAt: new Date(Date.now() + HOST_CODE_MINUTES * 60 * 1000),
    };
    if (previous && recent) {
      await prisma.hostSignup.update({
        where: { id: previous.id },
        data: { ...fields, sentCount: { increment: 1 } },
      });
    } else {
      await prisma.hostSignup.upsert({
        where: { email: school.email },
        create: { email: school.email, ...fields },
        update: { ...fields, sentCount: 1, createdAt: new Date() },
      });
    }

    const link = `${getAppBaseUrlFromRequest(request)}/api/auth/register/host/verify?token=${linkToken}`;
    await sendHostCodeEmail({ to: school.email, firstName: data.firstName, code, link });

    return NextResponse.json({ ok: true, email: school.email, schoolName: school.schoolName });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message ?? "Check the form" }, { status: 400 });
    }
    console.error("Host sign-up error:", error);
    return NextResponse.json({ error: "Could not send the code. Try again." }, { status: 500 });
  }
}

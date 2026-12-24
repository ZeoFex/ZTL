import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getAppBaseUrlFromRequest } from "@/lib/app-url";
import { issueEmailCode, needsEmailCode } from "@/lib/email-code";
import { prisma } from "@/lib/prisma";

/** Whether the signed-in account still has to confirm its email. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, emailCodeRequired: true, emailVerified: true },
  });
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  return NextResponse.json({ email: user.email, needsCode: needsEmailCode(user) });
}

/** Send the code again. */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, name: true, emailCodeRequired: true, emailVerified: true },
  });
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!needsEmailCode(user)) return NextResponse.json({ ok: true, already: true });
  const sent = await issueEmailCode(user, getAppBaseUrlFromRequest(request));
  if (!sent.ok) return NextResponse.json({ error: sent.error }, { status: 429 });
  return NextResponse.json({ ok: true });
}

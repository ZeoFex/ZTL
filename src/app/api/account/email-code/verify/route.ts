import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getAppBaseUrlFromRequest } from "@/lib/app-url";
import { confirmEmailCode, confirmEmailLink } from "@/lib/email-code";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { code?: string };
  const code = String(body.code ?? "").replace(/\D/g, "");
  if (code.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code from the email." }, { status: 400 });
  const result = await confirmEmailCode(session.user.id, code);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}

/** The link in the email. Works on any device, signed in or not. */
export async function GET(request: Request) {
  const base = getAppBaseUrlFromRequest(request);
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const ok = await confirmEmailLink(token);
  return NextResponse.redirect(`${base}/verify-otp?${ok ? "done=1" : "link=expired"}`);
}

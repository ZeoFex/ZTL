import { NextResponse } from "next/server";
import { getAppBaseUrl } from "@/lib/app-url";
import { recordConfirmation } from "@/lib/class-confirm";
import { verifyConfirmToken } from "@/lib/lesson-plan";

export const dynamic = "force-dynamic";

/** One-click "I will be there" from the email sent about an hour before a class. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("s") ?? "";
  const userId = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  const done = new URL("/class-confirmed", getAppBaseUrl());
  if (!sessionId || !userId || !verifyConfirmToken(sessionId, userId, token)) {
    done.searchParams.set("error", "This link is not valid.");
    return NextResponse.redirect(done);
  }
  const result = await recordConfirmation(sessionId, userId);
  if (!result.ok) {
    done.searchParams.set("error", result.error);
  } else {
    done.searchParams.set("title", result.title);
    done.searchParams.set("room", result.roomId);
  }
  return NextResponse.redirect(done);
}
